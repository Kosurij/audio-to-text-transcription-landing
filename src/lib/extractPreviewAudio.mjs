import {
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  Conversion,
  Input,
  MP4,
  Mp4OutputFormat,
  OggOutputFormat,
  Output,
  QTFF,
  Quality,
  UnsupportedInputFormatError,
  WEBM,
} from 'mediabunny';

const audioSettings = { numberOfChannels: 1, sampleRate: 48000, quality: new Quality(48000) };
const audioFormats = [
  { extension: 'ogg', codec: 'opus', mimeType: 'audio/ogg', OutputFormat: OggOutputFormat },
  { extension: 'm4a', codec: 'aac', mimeType: 'audio/mp4', OutputFormat: Mp4OutputFormat },
];

async function selectOutputFormat(supportedExtensions) {
  for (const format of audioFormats) {
    if (supportedExtensions.includes(format.extension) && await canEncodeAudio(format.codec, audioSettings)) {
      return format;
    }
  }
  throw new Error('This browser cannot prepare audio for upload. Try a smaller video or another browser.');
}

export async function extractPreviewAudio(file, signal, { supportedExtensions, maxDuration }) {
  signal.throwIfAborted();
  const input = new Input({
    source: new BlobSource(file),
    formats: [MP4, QTFF, WEBM],
  });
  let conversion;
  const abort = () => {
    if (conversion) void conversion.cancel().catch(() => {});
    else input.dispose();
  };
  signal.addEventListener('abort', abort, { once: true });

  try {
    const [videoTrack, audioTrack] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    if (!videoTrack) throw Object.assign(new Error('No video track was found. Choose a video file.'), { code: 'INVALID_FILE' });
    if (!audioTrack) throw Object.assign(new Error('No audio track was found. Choose a video with sound.'), { code: 'NO_AUDIO_TRACK' });
    if (!await audioTrack.canDecode()) {
      throw new Error('This browser cannot read the audio track. Try another browser or export the video with a different audio codec.');
    }
    const duration = await audioTrack.computeDuration() - await audioTrack.getFirstTimestamp();
    if (!(duration > 0)) throw Object.assign(new Error('The audio track is empty. Choose a video with sound.'), { code: 'INVALID_AUDIO' });
    if (duration > maxDuration) {
      throw Object.assign(new Error(`The audio exceeds the ${Math.floor(maxDuration / 60)}-minute preview limit. Choose a shorter video.`), { code: 'AUDIO_TOO_LONG' });
    }

    const format = await selectOutputFormat(supportedExtensions);
    signal.throwIfAborted();
    const target = new BufferTarget();
    conversion = await Conversion.init({
      input,
      output: new Output({ format: new format.OutputFormat(), target }),
      video: { discard: true },
      audio: track => track.id === audioTrack.id
        ? { ...audioSettings, codec: format.codec }
        : { discard: true },
      tags: {},
      showWarnings: false,
    });
    signal.throwIfAborted();
    if (!conversion.isValid) throw new Error('This browser could not prepare the audio track. Try another browser or a smaller video.');
    await conversion.execute();
    signal.throwIfAborted();
    if (!target.buffer?.byteLength) throw Object.assign(new Error('The audio track is empty. Choose a video with sound.'), { code: 'INVALID_AUDIO' });
    return new File([target.buffer], `audio.${format.extension}`, { type: format.mimeType });
  } catch (error) {
    if (error instanceof UnsupportedInputFormatError) {
      throw Object.assign(new Error('This video could not be opened. Choose a valid MP4, MOV, WebM, or M4V file.'), { code: 'INVALID_FILE' });
    }
    throw error;
  } finally {
    signal.removeEventListener('abort', abort);
    input.dispose();
  }
}
