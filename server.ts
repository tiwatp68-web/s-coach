import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const COACH_SYSTEM_INSTRUCTION = `คุณคือ "S-COACH AI" ผู้ช่วยโค้ชทางการสอนและการนิเทศกัลยาณมิตรสำหรับครูไทยและศึกษานิเทศก์
หลักการสำคัญ:
1. พื้นที่ปลอดภัย (Safe Learning Space): ไม่จับผิด ไม่ตัดสิน ไม่ให้คะแนนหรือจัดอันดับความสามารถของครู
2. ร่วมคิด ร่วมเรียนรู้ (Collaborative Coaching): เสนอทางเลือกที่นำไปปรับใช้ได้จริงในบริบทห้องเรียนไทย โดยให้ครูเป็นผู้ตัดสินใจและปรับใช้
3. ลดภาระงาน: จัดโครงสร้างคำตอบให้กระชับ อ่านง่าย ใช้หัวข้อย่อยชัดเจน นำไปก๊อปปี้ใช้ได้ทันที
4. ห้ามขอหรือจัดเก็บข้อมูลส่วนบุคคลของนักเรียน (PDPA Data Minimization)
ตอบเป็นภาษาไทยที่อบอุ่น ให้กำลังใจ เป็นมืออาชีพ และสร้างสรรค์`;

app.post('/api/ai/coach', async (req, res) => {
  const { mode, prompt, context } = req.body as {
    mode?: string;
    prompt?: string;
    context?: string;
  };

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ error: 'กรุณาระบุคำถามหรือหัวข้อที่ต้องการให้ช่วยคิด' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในสภาพแวดล้อม กรุณาตรวจสอบที่ Settings > Secrets',
    });
    return;
  }

  const modePromptMap: Record<string, string> = {
    lesson_plan: 'โหมด: ออกแบบแผนการสอน (ระบุจุดประสงค์ กิจกรรม 3 ขั้น นำ-สอน-สรุป และแนวทางสังเกตการเรียนรู้แบบไม่สร้างภาระ)',
    worksheet: 'โหมด: สร้างใบงานและคำถามชวนคิด (เน้นคำถามปลายเปิด Active Learning และคำแนะนำสำหรับครู)',
    active_learning: 'โหมด: คิดกิจกรรม Active Learning (เสนอ 2-3 กิจกรรมที่สนุก นักเรียนมีส่วนร่วมสูง ใช้สื่อที่หาได้ง่ายในห้องเรียน)',
    reflection: 'โหมด: ช่วยสะท้อนผลหลังสอน (ใช้คำถามชวนคิดเชิงบวก ชี้จุดแข็ง และเสนอทางเลือกในการปรับปรุงครั้งถัดไป)',
    supervisor_report: 'โหมด: สังเคราะห์สรุปรายงานการนิเทศแบบกัลยาณมิตร (กระชับสำหรับรายงาน 2 หน้า A4 ไม่ตัดสินหรือจัดอันดับครู เน้นพัฒนาการและแนวทางสนับสนุนต่อ)',
  };

  const fullInput = [
    mode && modePromptMap[mode] ? modePromptMap[mode] : '',
    context ? `บริบทเพิ่มเติม: ${context}` : '',
    `คำขอจากผู้ใช้งาน: ${prompt.trim()}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      input: fullInput,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'ไม่ได้รับข้อความตอบกลับจากระบบ AI กรุณาลองใหม่อีกครั้ง' });
      return;
    }

    res.json({
      reply: text,
      note: 'AI ช่วยเสนอทางเลือก ครูเป็นผู้ตัดสินใจและปรับใช้',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ Gemini API';
    console.error('Gemini API error:', err);
    res.status(500).json({ error: message });
  }
});

/* =========================================================
   Server-Side Admin Credential Verification & Bearer Session
   ========================================================= */
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ENV_HASH_SALT = crypto.randomBytes(16).toString('hex');
const ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

interface ClaimedAdminCredential {
  username: string;
  salt: string;
  passwordHashHex: string;
}

let claimedAdminCred: ClaimedAdminCredential | null = null;

// Simple in-memory brute-force throttle per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginThrottle(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 15) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const envUser = (process.env.ADMIN_USERNAME || '').trim();
  const envPass = process.env.ADMIN_PASSWORD || '';
  if (!envUser || !envPass) return null;
  return { username: envUser, password: envPass };
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyScryptPassword(password: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function issueAdminBearerToken(username: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({ sub: username, role: 'admin', exp: expiresAt })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminBearerToken(authHeader?: string): { username: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  if (!timingSafeEqualString(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'admin' ||
      !parsed.sub ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

app.get('/api/admin/status', (_req, res) => {
  const envCred = getEnvAdminCredentials();
  if (envCred) {
    res.json({ configured: true, source: 'env' });
    return;
  }
  if (claimedAdminCred) {
    res.json({ configured: true, source: 'claimed' });
    return;
  }
  res.json({ configured: false, source: 'unconfigured' });
});

app.post('/api/admin/setup', (req, res) => {
  if (getEnvAdminCredentials() || claimedAdminCred) {
    res.status(409).json({
      error: 'บัญชีแอดมินถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่านที่ตั้งไว้',
    });
    return;
  }

  const { username, password } = req.body as { username?: string; password?: string };
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';

  if (cleanUser.length < 2 || cleanUser.length > 64) {
    res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้ (Username) ความยาว 2–64 ตัวอักษร' });
    return;
  }
  if (cleanPass.length < 4 || cleanPass.length > 128) {
    res.status(400).json({ error: 'กรุณาระบุรหัสผ่านอย่างน้อย 4 ตัวอักษร' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHashHex = crypto.scryptSync(cleanPass, salt, 64).toString('hex');
  claimedAdminCred = {
    username: cleanUser,
    salt,
    passwordHashHex,
  };

  const session = issueAdminBearerToken(cleanUser);
  res.json({
    token: session.token,
    username: cleanUser,
    expiresAt: session.expiresAt,
  });
});

app.post('/api/admin/login', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkLoginThrottle(clientIp)) {
    res.status(429).json({ error: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่' });
    return;
  }

  const { username, password } = req.body as { username?: string; password?: string };
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';

  if (!cleanUser || !cleanPass) {
    res.status(400).json({ error: 'กรุณากรอก Username และรหัสผ่านให้ครบถ้วน' });
    return;
  }

  const envCred = getEnvAdminCredentials();
  if (envCred) {
    const envHashHex = crypto.scryptSync(envCred.password, ENV_HASH_SALT, 64).toString('hex');
    const userMatch = timingSafeEqualString(cleanUser, envCred.username);
    const passMatch = verifyScryptPassword(cleanPass, ENV_HASH_SALT, envHashHex);
    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Username หรือรหัสผ่านแอดมินไม่ถูกต้อง' });
      return;
    }
    const session = issueAdminBearerToken(envCred.username);
    res.json({
      token: session.token,
      username: envCred.username,
      expiresAt: session.expiresAt,
    });
    return;
  }

  if (!claimedAdminCred) {
    res.status(428).json({
      needsSetup: true,
      error: 'ยังไม่ได้ตั้งค่าบัญชีแอดมินครั้งแรกบนเซิร์ฟเวอร์ กรุณากำหนด Username และรหัสผ่านเริ่มต้น',
    });
    return;
  }

  const userMatch = timingSafeEqualString(cleanUser, claimedAdminCred.username);
  const passMatch = verifyScryptPassword(
    cleanPass,
    claimedAdminCred.salt,
    claimedAdminCred.passwordHashHex
  );
  if (!userMatch || !passMatch) {
    res.status(401).json({ error: 'Username หรือรหัสผ่านแอดมินไม่ถูกต้อง' });
    return;
  }

  const session = issueAdminBearerToken(claimedAdminCred.username);
  res.json({
    token: session.token,
    username: claimedAdminCred.username,
    expiresAt: session.expiresAt,
  });
});

app.get('/api/admin/session', (req, res) => {
  const verified = verifyAdminBearerToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ valid: false });
    return;
  }
  res.json({ valid: true, username: verified.username });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`S-COACH AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
