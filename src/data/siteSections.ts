export const siteSections = {
  tools: {
    name: 'Tools',
    href: '/tools/',
    description: 'Use our online transcription tools directly in your browser.',
    pages: [
      {
        name: 'Video to Text',
        href: '/tools/video-to-text/',
        group: 'Files & recording',
        icon: 'video',
        description: 'Upload a video or paste a YouTube link to get the transcript.'
      },
      {
        name: 'Voice Memos to Text',
        href: '/tools/voice-memos-to-text/',
        group: 'Files & recording',
        icon: 'waveform',
        description: 'Turn a saved voice memo from your phone or Mac into text you can copy.'
      },
      {
        name: 'Speech to Text',
        href: '/tools/speech-to-text/',
        group: 'Files & recording',
        icon: 'microphone',
        description: 'Record a message with your microphone, listen back, and turn it into text.'
      },
      {
        name: 'MP4 to Text',
        href: '/tools/mp4-to-text/',
        group: 'Files & recording',
        icon: 'file',
        description: 'Transcribe speech from an MP4 file up to 500 MB.'
      },
      {
        name: 'YouTube Video Transcript',
        href: '/tools/youtube-video-transcript/',
        group: 'Platforms & podcasts',
        icon: 'youtube',
        description: 'Find a phrase in a YouTube video and share a link to the moment you heard it.'
      },
      {
        name: 'Instagram Transcript',
        href: '/tools/instagram-transcript/',
        group: 'Platforms & podcasts',
        icon: 'instagram',
        description: 'Transcribe a public Instagram Reel from a link, upload a file or record tab audio.'
      },
      {
        name: 'TikTok Transcript',
        href: '/tools/tiktok-transcript/',
        group: 'Platforms & podcasts',
        icon: 'tiktok',
        description: 'Transcribe a public TikTok video from a link, upload a file or record tab audio.'
      },
      {
        name: 'Podcast Transcript',
        href: '/tools/podcast-transcript/',
        group: 'Platforms & podcasts',
        icon: 'podcast',
        description: 'Find a published transcript in a podcast feed or transcribe your own episode.'
      }
    ]
  },
  company: {
    name: 'Company',
    href: '/company/',
    description: 'Learn who builds Audio To Text Transcription and get in touch.',
    pages: [
      {
        name: 'About Us',
        href: '/company/about/',
        description: 'How the extension started and who builds it.'
      },
      {
        name: 'Contact Us',
        href: '/company/contact/',
        description: 'Ask a question, report a bug, or share feedback.'
      }
    ]
  },
  legal: {
    name: 'Legal',
    href: '/legal/',
    description: 'Privacy, terms, and refund information for Audio To Text Transcription.',
    pages: [
      {
        name: 'Privacy Policy',
        href: '/legal/privacy/',
        description: 'Learn what information we handle when you use the website and extension.'
      },
      {
        name: 'Terms of Service',
        href: '/legal/terms/',
        description: 'Read the terms for using our service, accounts, and subscriptions.'
      },
      {
        name: 'Refund Policy',
        href: '/legal/refund/',
        description: 'See how our money-back guarantee works and how to request a refund.'
      }
    ]
  }
};

export const toolGroups = [...new Set(siteSections.tools.pages.map(tool => tool.group))].map(name => ({
  name,
  pages: siteSections.tools.pages.filter(tool => tool.group === name),
}));

export function getBreadcrumbs(pathname: string, fallbackName?: string) {
  const href = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const home = { name: 'Home', href: '/' };

  for (const section of Object.values(siteSections)) {
    if (href === section.href) return [home, section];
    const page = section.pages.find(page => page.href === href);
    if (page) return [home, section, page];
  }

  return fallbackName ? [home, { name: fallbackName, href: pathname }] : [];
}
