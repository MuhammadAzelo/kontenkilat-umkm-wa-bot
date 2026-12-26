const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

let ffmpegPath = 'ffmpeg';
try {
  ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
} catch {
  try {
    ffmpegPath = require('ffmpeg-static');
  } catch {
    ffmpegPath = 'ffmpeg';
  }
}

function runFfmpeg(args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath || 'ffmpeg', args, { windowsHide: true });
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('Proses FFmpeg melebihi batas waktu.'));
    }, timeoutMs);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stderr });
      } else {
        const tail = stderr.trim().split('\n').slice(-6).join(' | ');
        reject(new Error(`FFmpeg gagal (kode ${code}): ${tail}`));
      }
    });
  });
}

async function probeMediaInfo(filePath) {
  return new Promise((resolve) => {
    const proc = spawn(ffmpegPath || 'ffmpeg', ['-i', filePath], { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', () => resolve({ duration: 0, hasAudio: false }));
    proc.on('close', () => {
      const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      let duration = 0;
      if (durMatch) {
        duration =
          Number(durMatch[1]) * 3600 +
          Number(durMatch[2]) * 60 +
          Number(durMatch[3]);
      }
      const hasAudio = /Stream\s+#\d+:\d+.*Audio:/i.test(stderr);
      resolve({ duration, hasAudio });
    });
  });
}

function findFontPath() {
  const candidates = [
    'C:\\Windows\\Fonts\\arialbd.ttf',
    'C:\\Windows\\Fonts\\segoeuib.ttf',
    'C:\\Windows\\Fonts\\arial.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate.replace(/\\/g, '/').replace(/:/g, '\\:');
    }
  }
  return '';
}

function escapeDrawtext(text) {
  // Strip emoji and non-ASCII symbols that standard system fonts cannot render reliably.
  const asciiSafe = String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 44);
  return asciiSafe
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/%/g, '\\%');
}

function wrapTextLines(text, maxPerLine = 22) {
  const words = text.split(' ').filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current + ' ' + word).length <= maxPerLine) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2).join('\n');
}

async function createSampleNoisyClip({ outputDir, shopName = 'UMKM Kuliner' }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const fileName = `sampel_bising_${Date.now()}.mp4`;
  const outputPath = path.join(outputDir, fileName);

  const fontFile = findFontPath();
  const label = escapeDrawtext(`REKAMAN MENTAH ${shopName.toUpperCase()}`);
  const subLabel = escapeDrawtext('SAMPEL BISING PINGGIR JALAN (DEMO)');

  let vf = 'format=yuv420p';
  if (fontFile) {
    vf = [
      `drawtext=fontfile='${fontFile}':text='${label}':fontcolor=white:fontsize=34:x=(w-text_w)/2:y=(h-text_h)/2-30`,
      `drawtext=fontfile='${fontFile}':text='${subLabel}':fontcolor=0xFDE68A:fontsize=22:x=(w-text_w)/2:y=(h-text_h)/2+26`,
      'format=yuv420p',
    ].join(',');
  }

  // Synthesize 6s vertical clip: 1.5s low-rumble noise + 3s sizzle + 1.5s trailing pause.
  const args = [
    '-y',
    '-f', 'lavfi',
    '-i', 'color=c=0x2B2118:s=720x1280:r=30:d=6',
    '-f', 'lavfi',
    '-i', "anoisesrc=d=6:c=brown:a=0.35,aeval='val(0)*(between(t,0,1.5)*0.9+between(t,1.5,4.8)*0.25+between(t,4.8,6)*0.02)+0.15*sin(2*PI*520*t)*between(t,1.5,4.5)'",
    '-vf', vf,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '28',
    '-c:a', 'aac',
    '-b:a', '96k',
    '-shortest',
    '-movflags', '+faststart',
    outputPath,
  ];

  await runFfmpeg(args, 60000);
  const stats = fs.statSync(outputPath);
  return {
    filePath: outputPath,
    fileName,
    sizeBytes: stats.size,
  };
}

async function normalizeClip({
  inputPath,
  tempOutputPath,
  maxClipSeconds,
  optNoise,
  optAutocut,
}) {
  const info = await probeMediaInfo(inputPath);
  const videoFilter =
    'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,setsar=1,format=yuv420p';

  const args = ['-y', '-i', inputPath];

  if (info.hasAudio) {
    const audioFilters = [];
    if (optNoise) {
      // Attenuate low motorbike rumble and harsh street hiss while lifting cooking sizzle.
      audioFilters.push('highpass=f=180', 'lowpass=f=7500', 'afftdn=nf=-25', 'dynaudnorm=f=150:g=11');
    }
    if (optAutocut) {
      audioFilters.push(
        'silenceremove=start_periods=1:start_duration=0.35:start_threshold=-38dB:detection=peak'
      );
    }

    args.push('-vf', videoFilter);
    if (audioFilters.length > 0) {
      args.push('-af', audioFilters.join(','));
    }
  } else {
    // Add silent stereo audio track so concat across mixed clips stays consistent.
    args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
    args.push('-map', '0:v:0', '-map', '1:a:0', '-vf', videoFilter, '-shortest');
  }

  if (optAutocut && maxClipSeconds > 0) {
    args.push('-t', String(maxClipSeconds));
  }

  args.push(
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '26',
    '-c:a', 'aac',
    '-ar', '44100',
    '-ac', '2',
    '-b:a', '128k',
    tempOutputPath
  );

  await runFfmpeg(args, 90000);
  const outInfo = await probeMediaInfo(tempOutputPath);
  return {
    inputDuration: info.duration,
    outputDuration: outInfo.duration,
  };
}

async function processSessionClips({
  clipPaths,
  outputDir,
  overlayText = '',
  shopHandle = '',
  options = {},
}) {
  if (!Array.isArray(clipPaths) || clipPaths.length === 0) {
    throw new Error('Belum ada klip video yang bisa diproses.');
  }

  const {
    optNoise = true,
    optAutocut = true,
    optBgm = true,
    optCaption = true,
  } = options;

  fs.mkdirSync(outputDir, { recursive: true });
  const jobId = `kk_${Date.now()}`;
  const workDir = path.join(outputDir, `tmp_${jobId}`);
  fs.mkdirSync(workDir, { recursive: true });

  const finalFileName = `${jobId}_siap_upload.mp4`;
  const finalOutputPath = path.join(outputDir, finalFileName);

  try {
    const maxClipSeconds = clipPaths.length === 1 ? 15 : Math.max(3.5, Math.min(5, 16 / clipPaths.length));
    const normalizedPaths = [];
    let totalInputDuration = 0;

    for (let i = 0; i < clipPaths.length; i++) {
      const normPath = path.join(workDir, `clip_${i}.mp4`);
      const stats = await normalizeClip({
        inputPath: clipPaths[i],
        tempOutputPath: normPath,
        maxClipSeconds,
        optNoise,
        optAutocut,
      });
      totalInputDuration += stats.inputDuration || 0;
      normalizedPaths.push(normPath);
    }

    let mergedPath = normalizedPaths[0];
    if (normalizedPaths.length > 1) {
      const concatListPath = path.join(workDir, 'concat.txt');
      const listContent = normalizedPaths
        .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
        .join('\n');
      fs.writeFileSync(concatListPath, listContent, 'utf8');

      mergedPath = path.join(workDir, 'merged.mp4');
      await runFfmpeg([
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-c', 'copy',
        mergedPath,
      ]);
    }

    const mergedInfo = await probeMediaInfo(mergedPath);
    const targetDuration = Math.max(2, Math.min(20, mergedInfo.duration || 12));

    const buildFinalArgs = (useTextOverlay) => {
      const args = ['-y', '-i', mergedPath];
      const filterParts = [];
      let videoMap = '0:v:0';
      let audioMap = '0:a:0';

      if (optBgm) {
        // Synthesize a light, royalty-free culinary rhythm bed at low volume.
        args.push(
          '-f', 'lavfi',
          '-t', String(targetDuration),
          '-i',
          "aevalsrc='0.06*sin(2*PI*220*t)*exp(-4*mod(t,0.5))+0.04*sin(2*PI*330*t)*exp(-5*mod(t+0.25,0.5))':s=44100:c=stereo"
        );
        filterParts.push('[0:a]volume=1.0[a0];[1:a]volume=0.25[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=2[aout]');
        audioMap = '[aout]';
      }

      const fontFile = findFontPath();
      const safeOverlay = escapeDrawtext(overlayText);
      const safeHandle = escapeDrawtext(shopHandle);

      if (useTextOverlay && optCaption && fontFile && safeOverlay) {
        const wrapped = wrapTextLines(safeOverlay, 20).replace(/\n/g, '\\n');
        let vChain =
          `[0:v]drawbox=x=36:y=150:w=648:h=136:color=0x111827@0.78:t=fill,` +
          `drawtext=fontfile='${fontFile}':text='${wrapped}':fontcolor=0xFDE68A:fontsize=38:line_spacing=10:x=(w-text_w)/2:y=184`;
        if (safeHandle) {
          vChain += `,drawtext=fontfile='${fontFile}':text='${safeHandle}':fontcolor=white@0.92:fontsize=24:x=40:y=h-76`;
        }
        vChain += '[vout]';
        filterParts.push(vChain);
        videoMap = '[vout]';
      }

      if (filterParts.length > 0) {
        args.push('-filter_complex', filterParts.join(';'));
      }

      args.push(
        '-map', videoMap,
        '-map', audioMap,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '24',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        finalOutputPath
      );

      return args;
    };

    try {
      await runFfmpeg(buildFinalArgs(true), 120000);
    } catch {
      // Retry without drawtext if an unexpected glyph or font path fails.
      await runFfmpeg(buildFinalArgs(false), 120000);
    }

    const finalInfo = await probeMediaInfo(finalOutputPath);
    const stats = fs.statSync(finalOutputPath);

    return {
      outputPath: finalOutputPath,
      fileName: finalFileName,
      publicUrl: `/media/outputs/${finalFileName}`,
      sizeBytes: stats.size,
      inputDurationSec: Number(totalInputDuration.toFixed(1)),
      outputDurationSec: Number((finalInfo.duration || targetDuration).toFixed(1)),
      options: { optNoise, optAutocut, optBgm, optCaption },
    };
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // Ignore temp cleanup failure.
    }
  }
}

module.exports = {
  createSampleNoisyClip,
  processSessionClips,
  probeMediaInfo,
};
