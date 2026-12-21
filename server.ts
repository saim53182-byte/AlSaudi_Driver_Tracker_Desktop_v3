import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface DriverContextItem {
  code: string;
  name: string;
  branch: string;
}

interface ExtractMovementRequest {
  imageBase64?: string;
  mimeType?: string;
  branches?: string[];
  drivers?: DriverContextItem[];
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

function normalizeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function loadLocalEnvIfNeeded(): void {
  if (process.env.GEMINI_API_KEY?.trim()) return;
  for (const filename of ['.env.local', '.env']) {
    const envPath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(envPath)) continue;
    try {
      const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.replace(/^\uFEFF/, '').trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        if (!key || process.env[key]?.trim()) continue;
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1).trim();
        }
        if (val) {
          process.env[key] = val;
        }
      }
      if (process.env.GEMINI_API_KEY?.trim()) return;
    } catch {
      // Ignore unreadable env files
    }
  }
}

loadLocalEnvIfNeeded();

function getGeminiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    loadLocalEnvIfNeeded();
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (
        err &&
        typeof err === 'object' &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.too.large'
      ) {
        res.status(413).json({
          error: 'حجم الصورة المرفقة كبير جداً. يرجى اختيار صورة أصغر أو أقل دقة ثم المحاولة مجدداً.',
        });
        return;
      }
      next(err);
    }
  );

  const autoStopEnabled = process.env.ALSAUDI_AUTO_STOP === '1';
  let pendingCloseTimer: ReturnType<typeof setTimeout> | null = null;
  let isShuttingDown = false;
  let viteServer: { close: () => Promise<void> } | null = null;
  let httpServer: ReturnType<typeof app.listen> | null = null;

  const shutdownServer = async (reason: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    if (pendingCloseTimer) {
      clearTimeout(pendingCloseTimer);
      pendingCloseTimer = null;
    }

    console.log(`Shutting down Al Saudi Tracker server (${reason})...`);

    const forceExitTimer = setTimeout(() => {
      process.exit(0);
    }, 1500);
    forceExitTimer.unref?.();

    try {
      if (viteServer) {
        await viteServer.close();
      }
    } catch {
      // Ignore Vite close errors during shutdown
    }

    if (httpServer) {
      const serverWithCloseAll = httpServer as ReturnType<typeof app.listen> & {
        closeAllConnections?: () => void;
      };
      serverWithCloseAll.closeAllConnections?.();
      httpServer.close(() => {
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  };

  app.get('/api/system/status', (_req, res) => {
    if (isShuttingDown) {
      res.status(503).json({ ok: false, autoStopEnabled, shuttingDown: true });
      return;
    }
    res.json({ ok: true, autoStopEnabled, shuttingDown: false });
  });

  app.post('/api/system/heartbeat', (_req, res) => {
    if (isShuttingDown) {
      res.status(503).json({ ok: false, autoStopEnabled, shuttingDown: true });
      return;
    }
    if (pendingCloseTimer) {
      clearTimeout(pendingCloseTimer);
      pendingCloseTimer = null;
    }
    res.json({ ok: true, autoStopEnabled });
  });

  app.post('/api/system/client-closed', (_req, res) => {
    if (autoStopEnabled && !isShuttingDown) {
      if (pendingCloseTimer) {
        clearTimeout(pendingCloseTimer);
      }
      pendingCloseTimer = setTimeout(() => {
        void shutdownServer('browser-closed');
      }, 10000);
      pendingCloseTimer.unref?.();
    }
    res.status(204).end();
  });

  app.post('/api/system/shutdown', (_req, res) => {
    res.json({ ok: true, message: 'تم إيقاف الخادم بنجاح.' });
    const timer = setTimeout(() => {
      void shutdownServer('user-requested');
    }, 120);
    timer.unref?.();
  });

  app.post('/api/movement-log/extract', async (req, res) => {
    try {
      const body = (req.body ?? {}) as ExtractMovementRequest;
      const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'image/jpeg';
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

      if (!rawBase64) {
        res.status(400).json({ error: 'يرجى إرفاق صورة صالحة لسجل حركة السائقين.' });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(rawMime)) {
        res.status(400).json({ error: 'صيغة الصورة غير مدعومة. يرجى رفع صورة JPEG أو PNG أو WebP.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'مفتاح خدمة قراءة الصور غير مهيأ على الخادم المحلي (GEMINI_API_KEY). لتشغيلها محلياً أضف ملف .env بجانب البرنامج يحتوي على GEMINI_API_KEY=مفتاحك، أو افتح رابط التطبيق السحابي.',
        });
        return;
      }

      const branches = Array.isArray(body.branches)
        ? body.branches.filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
        : [];
      const drivers = Array.isArray(body.drivers)
        ? body.drivers.filter(
            (d): d is DriverContextItem =>
              Boolean(d) && typeof d.code === 'string' && typeof d.name === 'string' && typeof d.branch === 'string'
          )
        : [];

      const driversReference = drivers
        .map((d) => `${d.code} | ${d.name} | الفرع: ${d.branch}`)
        .join('\n');

      const prompt = [
        'اقرأ صورة ورقة "سجل حركة السائقين" المكتوبة بخط اليد بدقة عالية.',
        'أولاً — تحديد الفرع والتاريخ:',
        '- انظر أولاً إلى خانة "الفرع:" في أعلى الورقة. إذا كان اسم الفرع مكتوباً بوضوح، اكتبه في branch وضع branchSource = "header".',
        '- إذا كانت خانة "الفرع:" فارغة أو غير مكتوبة أو غير مقروءة، فلا تترك branch فارغاً ولا تختر فرعاً عشوائياً؛ بل استنتج الفرع من أسماء السائقين المكتوبين في الجدول ومطابقتهم بقائمة السائقين أدناه (الأغلبية). إذا تعرّفت على الفرع من السائقين ضع branchSource = "drivers".',
        '- إذا لم تكفِ أسماء السائقين لتحديد الفرع، استنتج الفرع من أسماء الأحياء المتكررة في عمود "مكان الطلب" وضع branchSource = "location". وإذا تعذر تحديده تماماً اترك branch فارغاً "" وضع branchSource = "unknown".',
        '- التاريخ: استخرج التاريخ بصيغة YYYY-MM-DD (حوّل الأرقام العربية الهندية مثل ١٦/١٢/٢٠٢٦ إلى 2026-12-16) **فقط إذا كان هناك تاريخ مكتوب فعلاً في الورقة** وضع dateFound = true. إذا لم يوجد أي تاريخ مكتوب على الورقة، فاترك date فارغاً "" وضع dateFound = false ولا تخترع أو تخمّن تاريخاً من عندك.',
        'أعمدة الورقة من اليمين إلى اليسار هي:',
        '1) اسم السائق',
        '2) رقم الفاتورة (قد يكون رقماً واحداً أو عدة أرقام مثل 67-66 و 65؛ حوّل جميع الأرقام إلى أرقام إنجليزية واضحة)',
        '3) وقت الطلب (بصيغة HH:MM مثل 12:05 أو 11:54)',
        '4) مكان الطلب (الحي أو الجهة مثل الوزارات العليا، العليا، السليمانية، الرمال، المونسية)',
        '5) وقت خروج السائق (بصيغة HH:MM أو فارغ إذا لم يُكتب، مثل 12,5 بعد 11:54 تعني 12:05)',
        '6) وقت العودة (بصيغة HH:MM أو فارغ إذا لم يُكتب)',
        '7) حالة الطلب (أو فارغ إذا لم يُكتب)',
        branches.length > 0
          ? `قائمة الفروع المعتمدة في النظام: ${branches.join('، ')}. طابق اسم الفرع المكتوب أو المستنتج مع الاسم الرسمي المطابق تماماً من هذه القائمة.`
          : '',
        driversReference
          ? `قائمة السائقين المعتمدين في النظام:\n${driversReference}\nطابق الاسم المكتوب بخط اليد مع السائق الصحيح في القائمة (حتى لو كانت خانة "الفرع:" في أعلى الورقة فارغة؛ مثل "وسيم" -> em-0136، "مهند" -> em-0114، "ماجد" -> em-0111، "عبد الباسط" -> em-0138، "العربي" أو "عبد العليم" -> em-0137، "يونس" -> em-0130، "سليم" -> em-0132)، وضع كود السائق في matchedDriverCode. أما إذا لم يوجد تطابق واضح أو كان الاسم غريباً أو مبهماً (مثل كلمة "حجب") فاترك matchedDriverCode فارغاً "" واحتفظ بالنص المكتوب كما هو في driverName.`
          : '',
        'لا تُنشئ صفوفاً فارغة؛ أعد فقط الصفوف التي تحتوي على بيانات مكتوبة.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const modelCandidates = [
        'gemini-4-hydrogen',
        'gemini-helium',
        'gemini-3.5-flash-lite',
      ] as const;

      const isTransientDemandError = (err: unknown): boolean => {
        const status =
          err && typeof err === 'object' && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 0;
        if (status === 503 || status === 429 || status === 500 || status === 504) {
          return true;
        }
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        return (
          msg.includes('503') ||
          msg.includes('high demand') ||
          msg.includes('overloaded') ||
          msg.includes('unavailable') ||
          msg.includes('temporarily') ||
          msg.includes('rate limit')
        );
      };

      let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
      let lastModelError: unknown = null;

      for (let i = 0; i < modelCandidates.length; i += 1) {
        const model = modelCandidates[i];
        try {
          interaction = await ai.interactions.create({
            model,
            store: false,
            system_instruction:
              'أنت مدقق بيانات ميداني متخصص في قراءة استمارات وسجلات التوصيل المكتوبة بخط اليد باللغة العربية. التزم بالدقة الحرفية ولا تخترع صفوفاً غير مكتوبة في الورقة.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: rawBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              branch: {
                type: 'string',
                description: 'اسم الفرع المستخرج من أعلى الورقة أو المستنتج من السائقين/الأماكن',
              },
              branchSource: {
                type: 'string',
                enum: ['header', 'drivers', 'location', 'unknown'],
                description: 'مصدر معرفة الفرع: header إذا كان مكتوباً في أعلى الورقة، drivers إذا استُنتج من السائقين، location من مكان الطلب، unknown إذا تعذر تحديده',
              },
              date: {
                type: 'string',
                description: 'التاريخ بصيغة YYYY-MM-DD إن كان مكتوباً في الورقة فقط، وإلا فارغ ""',
              },
              dateFound: {
                type: 'boolean',
                description: 'true فقط إذا كان هناك تاريخ مكتوب فعلاً في الورقة، وإلا false',
              },
              entries: {
                type: 'array',
                description: 'الصفوف المكتوبة في جدول سجل حركة السائقين',
                items: {
                  type: 'object',
                  properties: {
                    driverName: { type: 'string' },
                    matchedDriverCode: { type: 'string' },
                    invoiceNumber: { type: 'string' },
                    orderTime: { type: 'string' },
                    location: { type: 'string' },
                    exitTime: { type: 'string' },
                    returnTime: { type: 'string' },
                    orderStatus: { type: 'string' },
                  },
                  required: [
                    'driverName',
                    'matchedDriverCode',
                    'invoiceNumber',
                    'orderTime',
                    'location',
                    'exitTime',
                    'returnTime',
                    'orderStatus',
                  ],
                },
              },
            },
            required: ['branch', 'branchSource', 'date', 'dateFound', 'entries'],
          },
        },
          });
          break;
        } catch (modelErr) {
          lastModelError = modelErr;
          if (!isTransientDemandError(modelErr) || i === modelCandidates.length - 1) {
            throw modelErr;
          }
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }

      if (!interaction) {
        throw lastModelError ?? new Error('لم تتم استجابة خدمة قراءة الصور.');
      }

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'لم يتمكن النظام من استخراج بيانات من الصورة.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        branch?: string;
        branchSource?: 'header' | 'drivers' | 'location' | 'unknown';
        date?: string;
        dateFound?: boolean;
        entries?: Array<{
          driverName?: string;
          matchedDriverCode?: string;
          invoiceNumber?: string;
          orderTime?: string;
          location?: string;
          exitTime?: string;
          returnTime?: string;
          orderStatus?: string;
        }>;
      };

      const cleanedEntries = (Array.isArray(parsed.entries) ? parsed.entries : [])
        .map((row) => ({
          driverName: String(row.driverName ?? '').trim(),
          matchedDriverCode: String(row.matchedDriverCode ?? '').trim().toLowerCase(),
          invoiceNumber: normalizeDigits(String(row.invoiceNumber ?? '').trim()),
          orderTime: normalizeDigits(String(row.orderTime ?? '').trim()).replace(/[,،]/g, ':'),
          location: String(row.location ?? '').trim(),
          exitTime: normalizeDigits(String(row.exitTime ?? '').trim()).replace(/[,،]/g, ':'),
          returnTime: normalizeDigits(String(row.returnTime ?? '').trim()).replace(/[,،]/g, ':'),
          orderStatus: String(row.orderStatus ?? '').trim(),
        }))
        .filter(
          (row) =>
            row.driverName ||
            row.invoiceNumber ||
            row.location ||
            row.orderTime ||
            row.exitTime ||
            row.returnTime
        );

      const cleanedDate = normalizeDigits(String(parsed.date ?? '').trim());
      const validSource =
        parsed.branchSource === 'header' ||
        parsed.branchSource === 'drivers' ||
        parsed.branchSource === 'location' ||
        parsed.branchSource === 'unknown'
          ? parsed.branchSource
          : 'unknown';

      res.json({
        branch: String(parsed.branch ?? '').trim(),
        branchSource: validSource,
        date: cleanedDate,
        dateFound: Boolean(parsed.dateFound && /^\d{4}-\d{2}-\d{2}$/.test(cleanedDate)),
        entries: cleanedEntries,
      });
    } catch (err) {
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const message = err instanceof Error ? err.message : 'حدث خطأ أثناء قراءة الصورة.';
      const lowerMsg = message.toLowerCase();
      if (status === 429 || lowerMsg.includes('429') || lowerMsg.includes('quota')) {
        res.status(429).json({
          error: 'تم تجاوز حد الطلبات المؤقت لخدمة قراءة الصور. انتظر قليلاً ثم حاول مجدداً.',
        });
        return;
      }
      if (
        status === 503 ||
        lowerMsg.includes('503') ||
        lowerMsg.includes('high demand') ||
        lowerMsg.includes('overloaded') ||
        lowerMsg.includes('unavailable')
      ) {
        res.status(503).json({
          error: 'خدمة قراءة الصور تشهد ضغطاً مؤقتاً حالياً من خوادم جوجل. انتظر دقيقة ثم أعد المحاولة.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(status).json({
          error: 'مفتاح خدمة قراءة الصور غير صالح أو لا يملك الصلاحية المطلوبة (GEMINI_API_KEY).',
        });
        return;
      }
      res.status(500).json({ error: `تعذر تحليل صورة سجل الحركة: ${message}` });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Al Saudi Tracker server running on http://0.0.0.0:${PORT}${
        autoStopEnabled ? ' (auto-stop enabled)' : ''
      }`
    );
  });

  // Do not auto-kill on idle heartbeat timeouts: PC sleep or browser tab throttling
  // previously stopped the server while the user still had the app open (causing Failed to fetch).
  // Real tab/browser closes trigger /api/system/client-closed via pagehide, and the user also has
  // the explicit shutdown button.

  process.once('SIGINT', () => {
    void shutdownServer('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdownServer('SIGTERM');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
