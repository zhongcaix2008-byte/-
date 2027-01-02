import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface CoachFrameInput {
  imageBase64?: string;
  mimeType?: string;
  label?: string;
}

interface CoachAnalyzeBody {
  imageBase64?: string;
  mimeType?: string;
  frames?: CoachFrameInput[];
  exerciseName?: string;
  englishName?: string;
  cameraAngleHint?: string;
  primaryMuscles?: string[];
  keyCues?: string[];
  commonMistakes?: string[];
}

const COACH_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    postureStatus: {
      type: 'string',
      enum: ['good', 'adjust', 'warning', 'not_visible'],
      description:
        'good=动作标准, adjust=需要微调, warning=存在明显代偿或受伤风险, not_visible=画面中未看清训练者或动作主体',
    },
    score: {
      type: 'integer',
      description: '当前动作序列标准度评分（0-100，若画面未看清则为0）',
    },
    headline: {
      type: 'string',
      description: '简短有力的核心教练口令（6-16个汉字）',
    },
    goodPoints: {
      type: 'array',
      items: { type: 'string' },
      description: '1-2条当前做得好的细节肯定',
    },
    corrections: {
      type: 'array',
      items: { type: 'string' },
      description: '1-3条具体、可直接执行的关节、轨迹与发力纠正建议',
    },
    voiceCue: {
      type: 'string',
      description: '适合训练中语音播报的一句话口令（10-22个汉字）',
    },
  },
  required: ['postureStatus', 'score', 'headline', 'goodPoints', 'corrections', 'voiceCue'],
};

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/coach/analyze', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: '未检测到 GEMINI_API_KEY，请在设置面板中配置 API Key 后重试。',
        });
      }

      const body = (req.body ?? {}) as CoachAnalyzeBody;
      const sanitizedFrames: Array<{ mimeType: string; data: string; label?: string }> = [];

      if (Array.isArray(body.frames) && body.frames.length > 0) {
        for (const f of body.frames.slice(0, 3)) {
          const data = typeof f?.imageBase64 === 'string' ? f.imageBase64.trim() : '';
          if (data.length >= 100) {
            const mimeType =
              f.mimeType === 'image/png' || f.mimeType === 'image/webp'
                ? f.mimeType
                : 'image/jpeg';
            sanitizedFrames.push({
              mimeType,
              data,
              label: typeof f.label === 'string' ? f.label.slice(0, 30) : undefined,
            });
          }
        }
      } else if (typeof body.imageBase64 === 'string' && body.imageBase64.trim().length >= 100) {
        const mimeType =
          body.mimeType === 'image/png' || body.mimeType === 'image/webp'
            ? body.mimeType
            : 'image/jpeg';
        sanitizedFrames.push({ mimeType, data: body.imageBase64.trim() });
      }

      if (sanitizedFrames.length === 0) {
        return res.status(400).json({ error: '缺少有效的摄像头画面数据。' });
      }

      const exerciseName = (body.exerciseName || '力量训练动作').slice(0, 60);
      const englishName = (body.englishName || '').slice(0, 80);
      const cameraAngleHint = (body.cameraAngleHint || '').slice(0, 120);
      const primaryMuscles = Array.isArray(body.primaryMuscles)
        ? body.primaryMuscles.slice(0, 6).join('、')
        : '';
      const keyCues = Array.isArray(body.keyCues)
        ? body.keyCues.slice(0, 5).map((s, i) => `${i + 1}. ${String(s).slice(0, 120)}`).join('\n')
        : '';
      const commonMistakes = Array.isArray(body.commonMistakes)
        ? body.commonMistakes.slice(0, 4).map((s, i) => `${i + 1}. ${String(s).slice(0, 120)}`).join('\n')
        : '';

      const isSequence = sanitizedFrames.length > 1;

      const systemInstruction = [
        '你是一名资深的 NSCA-CSCS 认证力量举与增肌私人教练，正在通过实时摄像头画面指导学员完成当前健身动作。',
        isSequence
          ? `你会收到按时间先后顺序连续采集的 ${sanitizedFrames.length} 帧动作画面（间隔约 0.55 秒），请对比前后帧的关节轨迹变化、离心控制、膝踝对齐、脊柱中立与髋肩同步性。`
          : '请仔细观察图片中训练者的真实姿态、关节角度（脊柱中立、肩胛、肘角、髋膝对齐）、重心与器械位置。',
        '严格遵守以下要求：',
        `1. 如果画面里没有人、被遮挡、光线太暗或完全看不出在做健身动作，必须将 postureStatus 设为 "not_visible"，score 设为 0，并礼貌提示如何调整手机机位${cameraAngleHint ? `（推荐：${cameraAngleHint}）` : ''}。`,
        '2. 如果能看到训练者，必须结合目标动作的生物力学标准给出精准、具体、无废话的中文私教纠错建议与即时语音口令。',
        '3. 输出必须是符合指定 Schema 的纯 JSON，所有文案使用简洁干练的中文。',
      ].join('\n');

      const userPrompt = [
        `当前目标动作：${exerciseName}${englishName ? ` (${englishName})` : ''}`,
        primaryMuscles ? `主练肌群：${primaryMuscles}` : '',
        cameraAngleHint ? `建议拍摄机位：${cameraAngleHint}` : '',
        keyCues ? `动作标准要点：\n${keyCues}` : '',
        commonMistakes ? `常见错误对照：\n${commonMistakes}` : '',
        isSequence
          ? `以上 ${sanitizedFrames.length} 张图片按时间顺序连续拍摄（第1帧 → 第${sanitizedFrames.length}帧）。请综合评估训练者的动作轨迹、节拍控制与关节稳定性，给出针对性纠错。`
          : '请分析这张实时录像画面中训练者的动作表现，给出针对性的指导与纠错。',
      ]
        .filter(Boolean)
        .join('\n\n');

      const inputBlocks: Array<
        { type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }
      > = [
        ...sanitizedFrames.map((f) => ({
          type: 'image' as const,
          mime_type: f.mimeType,
          data: f.data,
        })),
        {
          type: 'text',
          text: userPrompt,
        },
      ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputBlocks,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COACH_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const outputText = interaction.output_text?.trim();
      if (!outputText) {
        return res.status(502).json({ error: '教练分析未能返回有效结果，请稍后重试。' });
      }

      const parsed = JSON.parse(outputText);
      return res.json(parsed);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '分析动作画面时发生服务异常，请稍后重试。';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IronLog server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
