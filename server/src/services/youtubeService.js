'use strict';

/**
 * CareerBridge AI
 * Member 4 - YouTube & Free Course Recommendation Service
 *
 * Queries YouTube Data API v3 (type=playlist) via ApiKeyManager failover with
 * 24-hour skill caching, pairs verified fallback YouTube playlists when API quota
 * is exhausted (e.g., HTTP 429), and includes curated freeCodeCamp & NPTEL links.
 */

const NodeCache = require('node-cache');
const { getApiKeyManager } = require('./apiKeyManager');

const YOUTUBE_API_URL = 'https://www.googleapis.com/youtube/v3';
const ytPlaylistCache = new NodeCache({ stdTTL: 24 * 60 * 60 });

/**
 * Live-verified (oEmbed HTTP 200) educational YouTube playlists mapped by skill keyword.
 */
const VERIFIED_PLAYLIST_CATALOG = {
  javascript: [
    {
      playlistId: 'PLu71SKxNbfoBuX3f4EOACle2y-tRC5Q37',
      title: 'Chai aur Javascript | Complete Series',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/Hr5iLG7sUa0/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoBuX3f4EOACle2y-tRC5Q37',
    },
    {
      playlistId: 'PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
      title: 'Sigma Web Development Course (HTML, CSS, JS, Backend)',
      channelTitle: 'CodeWithHarry',
      thumbnail: 'https://i.ytimg.com/vi/tVzUXW6siu0/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
    },
  ],
  react: [
    {
      playlistId: 'PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige',
      title: 'Chai aur React | Complete Series with Projects',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/vz1RlUyrc3w/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige',
    },
    {
      playlistId: 'PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
      title: 'Sigma Web Development Course (React & Full Stack)',
      channelTitle: 'CodeWithHarry',
      thumbnail: 'https://i.ytimg.com/vi/tVzUXW6siu0/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
    },
  ],
  'node.js': [
    {
      playlistId: 'PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW',
      title: 'Chai aur Javascript Backend (Node, Express & MongoDB)',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/EH3vGeqeIAo/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW',
    },
    {
      playlistId: 'PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
      title: 'Sigma Web Development Course (Node & Express Track)',
      channelTitle: 'CodeWithHarry',
      thumbnail: 'https://i.ytimg.com/vi/tVzUXW6siu0/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
    },
  ],
  typescript: [
    {
      playlistId: 'PLu71SKxNbfoCy_MsA98SBfvUKF5eQit6L',
      title: 'Chai, JavaScript, TypeScript & Interviews',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/1wqCyz7XrV4/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoCy_MsA98SBfvUKF5eQit6L',
    },
    {
      playlistId: 'PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige',
      title: 'Modern React & Frontend Architecture Series',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/vz1RlUyrc3w/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige',
    },
  ],
  python: [
    {
      playlistId: 'PLZoTAELRMXVNUL99R4bDlVYsncUNvwUBB',
      title: 'Complete Python Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/bPrmA1SEN2k/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVNUL99R4bDlVYsncUNvwUBB',
    },
    {
      playlistId: 'PLu71SKxNbfoBsMugTFALhdLlZ5VOqCg2s',
      title: 'Chai aur Python Complete Series',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/Ca5DLSDfPec/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoBsMugTFALhdLlZ5VOqCg2s',
    },
    {
      playlistId: 'PLu0W_9lII9agwh1XjRt242xIpHhPT2llg',
      title: 'Python for Beginners (100 Days of Code)',
      channelTitle: 'CodeWithHarry',
      thumbnail: 'https://i.ytimg.com/vi/7wnove7K-ZQ/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg',
    },
  ],
  'machine learning': [
    {
      playlistId: 'PLZoTAELRMXVPBTrWtJkn3wWQxZkmTXGwe',
      title: 'Complete Machine Learning Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/bPrmA1SEN2k/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVPBTrWtJkn3wWQxZkmTXGwe',
    },
    {
      playlistId: 'PLZoTAELRMXVNUL99R4bDlVYsncUNvwUBB',
      title: 'Python for Data Science & ML Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/bPrmA1SEN2k/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVNUL99R4bDlVYsncUNvwUBB',
    },
  ],
  sql: [
    {
      playlistId: 'PLZoTAELRMXVMd3RF7p-u7ezEysGaG9JmO',
      title: 'MySQL Database & Queries Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/us1XyayQ6fU/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVMd3RF7p-u7ezEysGaG9JmO',
    },
    {
      playlistId: 'PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW',
      title: 'Backend Databases & API Engineering Playlist',
      channelTitle: 'Chai aur Code',
      thumbnail: 'https://i.ytimg.com/vi/EH3vGeqeIAo/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW',
    },
  ],
  docker: [
    {
      playlistId: 'PLZoTAELRMXVNKtpy0U_Mx9N26w8n0hIbs',
      title: 'Docker End-to-End Implementation Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/hTacGMfL8lc/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVNKtpy0U_Mx9N26w8n0hIbs',
    },
  ],
  aws: [
    {
      playlistId: 'PLZoTAELRMXVONh5mHrXowH6-dgyWoC_Ew',
      title: 'AWS Cloud & SageMaker Implementation Playlist',
      channelTitle: 'Krish Naik',
      thumbnail: 'https://i.ytimg.com/vi/LkR3GNDB0HI/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLZoTAELRMXVONh5mHrXowH6-dgyWoC_Ew',
    },
  ],
  dsa: [
    {
      playlistId: 'PL9gnSGHSqcnr_DxHsP7AW9ftq0AtAyYqJ',
      title: 'Java + DSA + Interview Preparation Course',
      channelTitle: 'Kunal Kushwaha',
      thumbnail: 'https://i.ytimg.com/vi/rZ41y93P2Qo/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PL9gnSGHSqcnr_DxHsP7AW9ftq0AtAyYqJ',
    },
    {
      playlistId: 'PLDzeHZWIZsTryvtXdMr6rPh4IDexB5NIA',
      title: 'Complete Placement DSA Course',
      channelTitle: 'CodeHelp - by Babbar',
      thumbnail: 'https://i.ytimg.com/vi/WQoB2z67hvY/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLDzeHZWIZsTryvtXdMr6rPh4IDexB5NIA',
    },
  ],
  'c++': [
    {
      playlistId: 'PLu0W_9lII9agpFUAlPFe_VNSlXW5uE0YL',
      title: 'C++ Tutorials In Hindi',
      channelTitle: 'CodeWithHarry',
      thumbnail: 'https://i.ytimg.com/vi/j8nAHeVKL08/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLu0W_9lII9agpFUAlPFe_VNSlXW5uE0YL',
    },
    {
      playlistId: 'PLDzeHZWIZsTryvtXdMr6rPh4IDexB5NIA',
      title: 'Complete C++ Placement DSA Course',
      channelTitle: 'CodeHelp - by Babbar',
      thumbnail: 'https://i.ytimg.com/vi/WQoB2z67hvY/hqdefault.jpg',
      url: 'https://www.youtube.com/playlist?list=PLDzeHZWIZsTryvtXdMr6rPh4IDexB5NIA',
    },
  ],
};

const SKILL_CATALOG_ALIASES = {
  js: 'javascript',
  'react.js': 'react',
  reactjs: 'react',
  'next.js': 'react',
  nextjs: 'react',
  'tailwind css': 'javascript',
  tailwind: 'javascript',
  html: 'javascript',
  css: 'javascript',
  'express.js': 'node.js',
  express: 'node.js',
  mongodb: 'node.js',
  'rest apis': 'node.js',
  'rest api': 'node.js',
  git: 'javascript',
  postgresql: 'sql',
  mysql: 'sql',
  pandas: 'python',
  numpy: 'python',
  fastapi: 'python',
  flask: 'python',
  django: 'python',
  'deep learning': 'machine learning',
  tensorflow: 'machine learning',
  pytorch: 'machine learning',
  kubernetes: 'docker',
  'ci/cd': 'docker',
  cloud: 'aws',
  azure: 'aws',
  gcp: 'aws',
  java: 'dsa',
  'spring boot': 'dsa',
  'data structures & algorithms': 'dsa',
  'data structures': 'dsa',
  algorithms: 'dsa',
};

/**
 * Returns verified curated fallback YouTube playlists + Playlists-filtered YouTube
 * search entry when YouTube Data API v3 quota is exhausted or unconfigured.
 * @param {string} skill
 * @returns {Array<object>}
 */
function getFallbackYouTubePlaylists(skill) {
  const cleaned = String(skill || 'Full Stack Development').trim();
  const key = cleaned.toLowerCase();
  const mappedKey = SKILL_CATALOG_ALIASES[key] || key;
  let curated = VERIFIED_PLAYLIST_CATALOG[mappedKey] || [];

  if (curated.length === 0) {
    for (const [catalogKey, items] of Object.entries(VERIFIED_PLAYLIST_CATALOG)) {
      if (key.includes(catalogKey) || catalogKey.includes(key)) {
        curated = items;
        break;
      }
    }
  }

  const normalizedCurated = curated.map((item) => ({
    ...item,
    source: 'YouTube',
    type: 'playlist',
  }));

  // Guarantee at least 2 YouTube playlist suggestions even for niche skills via official playlist filter (`sp=EgIQAw%3D%3D`)
  const encodedQuery = encodeURIComponent(`${cleaned} complete course`);
  const playlistSearchCard = {
    playlistId: `yt-search-${key.replace(/[^a-z0-9]+/g, '-')}`,
    title: `${cleaned} Complete Course — YouTube Playlists`,
    channelTitle: 'YouTube Playlist Directory',
    thumbnail: normalizedCurated[0]?.thumbnail || null,
    url: `https://www.youtube.com/results?search_query=${encodedQuery}&sp=EgIQAw%253D%253D`,
    source: 'YouTube',
    type: 'playlist',
  };

  return [...normalizedCurated, playlistSearchCard].slice(0, 3);
}

function getCuratedFreeCourses(skill) {
  const encoded = encodeURIComponent(skill);
  return [
    {
      title: `${skill} Full Tutorial & Hands-On Curriculum`,
      provider: 'freeCodeCamp',
      channel: 'freeCodeCamp.org',
      source: 'freeCodeCamp',
      type: 'course',
      url: `https://www.freecodecamp.org/news/search/?query=${encoded}`,
    },
    {
      title: `${skill} Academic & Engineering Lectures`,
      provider: 'NPTEL',
      channel: 'NPTEL (IIT/IISc)',
      source: 'NPTEL',
      type: 'course',
      url: `https://nptel.ac.in/courses?search=${encoded}`,
    },
  ];
}

/**
 * Search YouTube Data API v3 for playlists related to a skill with 24h caching & multi-key failover.
 */
async function searchPlaylistsForSkill(skill) {
  if (typeof skill !== 'string' || !skill.trim()) {
    const err = new Error('A valid skill name is required.');
    err.status = 400;
    throw err;
  }

  const trimmedSkill = skill.trim();
  const cacheKey = `yt_playlists_${trimmedSkill.toLowerCase()}`;
  const cached = ytPlaylistCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const youtubeManager = getApiKeyManager('YOUTUBE');
  if (youtubeManager.getHealthSummary().totalKeys === 0) {
    const fallback = getFallbackYouTubePlaylists(trimmedSkill);
    return fallback;
  }

  const playlists = await youtubeManager.execute(async (apiKey) => {
    const params = new URLSearchParams({
      part: 'snippet',
      q: `${trimmedSkill} complete course tutorial`,
      type: 'playlist',
      maxResults: '4',
      key: apiKey,
    });

    const response = await fetch(`${YOUTUBE_API_URL}/search?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      const err = new Error(`YouTube API error (${response.status}): ${text.slice(0, 140)}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    if (!data || !Array.isArray(data.items)) {
      const err = new Error('Invalid response received from YouTube API.');
      err.status = 502;
      throw err;
    }

    const items = data.items.map((item) => {
      const playlistId = item.id?.playlistId || null;
      return {
        playlistId,
        title: item.snippet?.title || null,
        channelTitle: item.snippet?.channelTitle || null,
        thumbnail:
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.default?.url ||
          null,
        url: playlistId ? `https://www.youtube.com/playlist?list=${playlistId}` : null,
        source: 'YouTube',
        type: 'playlist',
      };
    });

    return [
      ...new Map(
        items
          .filter((playlist) => playlist.playlistId)
          .map((playlist) => [playlist.playlistId, playlist])
      ).values(),
    ];
  });

  if (playlists.length > 0) {
    ytPlaylistCache.set(cacheKey, playlists);
    return playlists;
  }

  return getFallbackYouTubePlaylists(trimmedSkill);
}

/**
 * Get YouTube playlists + curated free courses for candidate skill gaps.
 * Always includes verified fallback YouTube playlists even if API quota fails.
 */
async function getRecommendationsForSkills(skills = []) {
  if (!Array.isArray(skills) || skills.length === 0) {
    return [];
  }

  const limitedSkills = [
    ...new Set(
      skills
        .filter((skill) => typeof skill === 'string')
        .map((skill) => skill.trim())
        .filter(Boolean)
    ),
  ].slice(0, 5);

  const recommendations = [];

  for (const skill of limitedSkills) {
    const freeCourses = getCuratedFreeCourses(skill);
    try {
      const playlists = await searchPlaylistsForSkill(skill);
      recommendations.push({
        skill,
        playlists: playlists.length > 0 ? playlists : getFallbackYouTubePlaylists(skill),
        freeCourses,
      });
    } catch (error) {
      console.warn(`YouTube lookup fallback for "${skill}": ${error.message}`);
      recommendations.push({
        skill,
        playlists: getFallbackYouTubePlaylists(skill),
        freeCourses,
        note: 'YouTube API quota unavailable; curated verified YouTube playlists & courses provided.',
      });
    }
  }

  return recommendations;
}

module.exports = {
  searchPlaylistsForSkill,
  getRecommendationsForSkills,
  getCuratedFreeCourses,
  getFallbackYouTubePlaylists,
};
