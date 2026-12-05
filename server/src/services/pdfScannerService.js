'use strict';

const fs = require('fs');
const zlib = require('zlib');
const pdfParse = require('pdf-parse');
const { normalizeSkill } = require('../config/constants');
const { generateGeminiJson } = require('./geminiClient');

/**
 * Canonical skill catalog with regex matchers for deterministic extraction.
 * Ordered so more specific tokens (e.g. Next.js, Node.js, C++) match cleanly.
 */
const SKILL_MATCHERS = [
  { name: 'JavaScript', pattern: /\b(javascript|js|es6)\b/i },
  { name: 'TypeScript', pattern: /\b(typescript|ts)\b/i },
  { name: 'Python', pattern: /\bpython\b/i },
  { name: 'Java', pattern: /\bjava\b(?!script)/i },
  { name: 'C++', pattern: /(?:^|[\s,;/|(])c\+\+(?=$|[\s,;/)])/i },
  { name: 'C#', pattern: /(?:^|[\s,;/|(])c#(?=$|[\s,;/)])/i },
  { name: 'C', pattern: /(?:^|[\s,;/|(])c(?=$|[\s,;/)])/i },
  { name: 'Go', pattern: /\b(golang|go lang)\b/i },
  { name: 'React', pattern: /\b(react|react\.js|reactjs)\b/i },
  { name: 'Next.js', pattern: /\b(next\.js|nextjs)\b/i },
  { name: 'Node.js', pattern: /\b(node|node\.js|nodejs)\b/i },
  { name: 'Express.js', pattern: /\b(express|express\.js|expressjs)\b/i },
  { name: 'HTML', pattern: /\b(html|html5)\b/i },
  { name: 'CSS', pattern: /\b(css|css3)\b/i },
  { name: 'Tailwind CSS', pattern: /\b(tailwind|tailwindcss|tailwind css)\b/i },
  { name: 'MongoDB', pattern: /\b(mongodb|mongo|mongoose)\b/i },
  { name: 'PostgreSQL', pattern: /\b(postgresql|postgres)\b/i },
  { name: 'MySQL', pattern: /\bmysql\b/i },
  { name: 'SQL', pattern: /\bsql\b/i },
  { name: 'REST APIs', pattern: /\b(rest|restful|rest api|rest apis)\b/i },
  { name: 'GraphQL', pattern: /\bgraphql\b/i },
  { name: 'Git', pattern: /\b(git|github|gitlab)\b/i },
  { name: 'Docker', pattern: /\bdocker\b/i },
  { name: 'Kubernetes', pattern: /\b(kubernetes|k8s)\b/i },
  { name: 'AWS', pattern: /\b(aws|amazon web services|ec2|s3|lambda)\b/i },
  { name: 'Azure', pattern: /\b(azure|microsoft azure)\b/i },
  { name: 'GCP', pattern: /\b(gcp|google cloud)\b/i },
  { name: 'Linux', pattern: /\b(linux|ubuntu|bash|shell scripting)\b/i },
  { name: 'CI/CD', pattern: /\b(ci\/cd|github actions|jenkins)\b/i },
  { name: 'Terraform', pattern: /\bterraform\b/i },
  { name: 'Machine Learning', pattern: /\b(machine learning|ml|scikit-learn|sklearn)\b/i },
  { name: 'Deep Learning', pattern: /\b(deep learning|neural networks|cnn|rnn|nlp)\b/i },
  { name: 'TensorFlow', pattern: /\btensorflow\b/i },
  { name: 'PyTorch', pattern: /\bpytorch\b/i },
  { name: 'Pandas', pattern: /\bpandas\b/i },
  { name: 'NumPy', pattern: /\bnumpy\b/i },
  { name: 'Power BI', pattern: /\b(power bi|powerbi)\b/i },
  { name: 'Tableau', pattern: /\btableau\b/i },
  { name: 'Data Structures & Algorithms', pattern: /\b(data structures|algorithms|dsa)\b/i },
  { name: 'Cybersecurity', pattern: /\b(cybersecurity|cyber security|infosec|owasp)\b/i },
  { name: 'Network Security', pattern: /\b(network security|firewalls|wireshark|nmap)\b/i },
  { name: 'Penetration Testing', pattern: /\b(penetration testing|pentesting|burp suite|kali linux|ethical hacking)\b/i },
  { name: 'SIEM', pattern: /\b(siem|splunk|soc)\b/i },
  { name: 'FastAPI', pattern: /\bfastapi\b/i },
  { name: 'Flask', pattern: /\bflask\b/i },
  { name: 'Django', pattern: /\bdjango\b/i },
  { name: 'Spring Boot', pattern: /\bspring boot\b/i },
  { name: 'Redis', pattern: /\bredis\b/i },
];

const DOMAIN_KEYWORDS = [
  { domain: 'AI/ML', keywords: ['machine learning', 'deep learning', 'tensorflow', 'pytorch', 'llm', 'nlp', 'ai'] },
  { domain: 'Data Science', keywords: ['data science', 'data analyst', 'pandas', 'numpy', 'tableau', 'power bi', 'statistics'] },
  { domain: 'Cybersecurity', keywords: ['cybersecurity', 'penetration testing', 'owasp', 'wireshark', 'siem', 'network security'] },
  { domain: 'Cloud', keywords: ['aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'devops', 'ci/cd'] },
  { domain: 'Web Development', keywords: ['react', 'next.js', 'node.js', 'express.js', 'html', 'css', 'tailwind', 'mern', 'full stack'] },
];

/**
 * Strips null bytes, control chars, and excessive whitespace from extracted text.
 * @param {string} text
 * @returns {string}
 */
const cleanBufferText = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/\0/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

/**
 * Extracts and cleans text from a PDF Buffer using `pdf-parse`.
 * @param {Buffer | Uint8Array} buffer
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractPdfTextFromBuffer = async (buffer) => {
  // Copy into a fresh Uint8Array so pooled Node Buffers don't misalign PDF.js byte offsets.
  const parsed = await pdfParse(new Uint8Array(buffer));
  const cleanedText = cleanBufferText(parsed.text);

  if (cleanedText.length < 20) {
    const err = new Error(
      'Unable to extract readable text from this PDF. Please upload a text-based PDF resume (not a blank or image-only scan).'
    );
    err.status = 400;
    throw err;
  }

  return {
    text: cleanedText,
    pageCount: parsed.numpages || 1,
  };
};

/**
 * Extracts and cleans text from a PDF file path using `pdf-parse`.
 * @param {string} filePath
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractPdfText = async (filePath) => {
  const buffer = await fs.promises.readFile(filePath);
  return extractPdfTextFromBuffer(buffer);
};

/**
 * Decodes XML entities and strips WordprocessingML tags into readable plain text.
 * @param {string} xml
 * @returns {string}
 */
const xmlToPlainText = (xml) => {
  if (!xml || typeof xml !== 'string') return '';
  return xml
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<w:(?:br|cr)[^>]*\/?>/gi, '\n')
    .replace(/<w:tab[^>]*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
};

/**
 * Extracts text from a `.docx` ZIP Buffer (`word/document.xml`) using Node's built-in `zlib`.
 * @param {Buffer} buf
 * @returns {{ text: string, pageCount: number }}
 */
const extractDocxTextFromBuffer = (buf) => {
  const minPos = Math.max(0, buf.length - 65557);
  let eocdPos = -1;
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos === -1) {
    const err = new Error('Invalid or corrupted .docx archive.');
    err.status = 400;
    throw err;
  }

  const totalEntries = buf.readUInt16LE(eocdPos + 10);
  let cdOffset = buf.readUInt32LE(eocdPos + 16);
  const xmlSegments = [];

  for (let idx = 0; idx < totalEntries && cdOffset + 46 <= buf.length; idx++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compressionMethod = buf.readUInt16LE(cdOffset + 10);
    const compressedSize = buf.readUInt32LE(cdOffset + 20);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localOffset = buf.readUInt32LE(cdOffset + 42);
    const entryName = buf.toString('utf8', cdOffset + 46, cdOffset + 46 + nameLen);
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (/^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(entryName)) {
      if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) continue;
      const localNameLen = buf.readUInt16LE(localOffset + 26);
      const localExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const compressedData = buf.subarray(dataStart, dataStart + compressedSize);
      const rawXml =
        compressionMethod === 8
          ? zlib.inflateRawSync(compressedData).toString('utf8')
          : compressionMethod === 0
          ? compressedData.toString('utf8')
          : '';
      if (rawXml) {
        xmlSegments.push(xmlToPlainText(rawXml));
      }
    }
  }

  const cleanedText = cleanBufferText(xmlSegments.join('\n'));
  if (cleanedText.length < 20) {
    const err = new Error('Unable to extract readable text from this .docx file.');
    err.status = 400;
    throw err;
  }

  return { text: cleanedText, pageCount: 1 };
};

/**
 * Extracts text from a `.docx` file path.
 * @param {string} filePath
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractDocxText = async (filePath) => {
  const buf = await fs.promises.readFile(filePath);
  return extractDocxTextFromBuffer(buf);
};

/**
 * Unified resume text extractor from an in-memory Buffer supporting `.pdf`, `.docx`, `.txt`, and `.md`.
 * @param {Buffer} buffer
 * @param {string} [originalName='']
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractResumeTextFromBuffer = async (buffer, originalName = '') => {
  const lower = String(originalName).toLowerCase();
  if (lower.endsWith('.docx')) {
    return extractDocxTextFromBuffer(buffer);
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const cleanedText = cleanBufferText(Buffer.isBuffer(buffer) ? buffer.toString('utf8') : String(buffer || ''));
    if (cleanedText.length < 20) {
      const err = new Error('Uploaded text resume is too short (minimum 20 readable characters).');
      err.status = 400;
      throw err;
    }
    return { text: cleanedText, pageCount: 1 };
  }
  return extractPdfTextFromBuffer(buffer);
};

/**
 * Unified resume text extractor from disk path supporting `.pdf`, `.docx`, `.txt`, and `.md` files.
 * @param {string} filePath
 * @param {string} [originalName='']
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractResumeTextFromFile = async (filePath, originalName = '') => {
  const buffer = await fs.promises.readFile(filePath);
  return extractResumeTextFromBuffer(buffer, originalName || filePath);
};

/**
 * Infers candidate experience level deterministically from resume text.
 * @param {string} rawText
 * @param {{ experience?: string[] }} [sections]
 * @returns {string}
 */
const inferExperienceLevel = (rawText, sections = {}) => {
  const yearsMatch = rawText.match(/(\d+)\+?\s*years?\s*(?:of\s*)?(?:experience|exp)/i);
  if (yearsMatch) {
    const years = Number(yearsMatch[1]);
    if (years >= 3) return '3+ Years';
    if (years >= 1) return '1-3 Years';
    return '0-1 Years';
  }
  const expCount = Array.isArray(sections.experience) ? sections.experience.length : 0;
  if (expCount >= 2 || /\bsoftware\s+engineer\b|\bfull\s+stack\s+developer\b/i.test(rawText)) {
    return '0-1 Years';
  }
  return 'Fresher / Student';
};

/**
 * Splits resume text into bullet/line items under matching section headers.
 * @param {string} text
 * @returns {Record<string, string[]>}
 */
const extractSections = (text) => {
  const sections = { education: [], projects: [], experience: [] };
  let activeSection = null;

  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const upper = line.toUpperCase().replace(/[^A-Z ]/g, '').trim();
    if (/^(EDUCATION|ACADEMIC BACKGROUND|QUALIFICATIONS?)$/.test(upper)) {
      activeSection = 'education';
      continue;
    }
    if (/^(PROJECTS?|ACADEMIC PROJECTS?|PERSONAL PROJECTS?)$/.test(upper)) {
      activeSection = 'projects';
      continue;
    }
    if (/^(EXPERIENCE|WORK EXPERIENCE|INTERNSHIPS?|EMPLOYMENT)$/.test(upper)) {
      activeSection = 'experience';
      continue;
    }
    if (/^(SKILLS?|TECHNICAL SKILLS?|CERTIFICATIONS?|ACHIEVEMENTS?|SUMMARY|OBJECTIVE)$/.test(upper)) {
      activeSection = null;
      continue;
    }

    if (activeSection && sections[activeSection].length < 8) {
      sections[activeSection].push(line.replace(/^[•\-*]\s*/, ''));
    }
  }

  return sections;
};

/**
 * Infers the best CareerBridge AI domain from targetRole, interests, and skills.
 * @param {string} textCorpus
 * @returns {string}
 */
const inferDomain = (textCorpus) => {
  const lower = (textCorpus || '').toLowerCase();
  let bestDomain = 'Software Engineering';
  let bestHits = 0;

  for (const entry of DOMAIN_KEYWORDS) {
    const hits = entry.keywords.reduce((count, kw) => (lower.includes(kw) ? count + 1 : count), 0);
    if (hits > bestHits) {
      bestHits = hits;
      bestDomain = entry.domain;
    }
  }

  return bestDomain;
};

/**
 * Deterministic fallback resume extractor (zero external API dependencies).
 */
const extractDeterministicProfile = (rawText, { targetRole = '', domain = '', interests = [] } = {}) => {
  const lines = rawText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const firstLine = lines[0] || '';
  const plausibleName =
    firstLine.length >= 2 &&
    firstLine.length <= 50 &&
    !firstLine.includes('@') &&
    !/^(resume|curriculum vitae|cv)$/i.test(firstLine)
      ? firstLine
      : 'Candidate';

  const matchedSkills = [];
  for (const matcher of SKILL_MATCHERS) {
    if (matcher.pattern.test(rawText)) {
      matchedSkills.push(matcher.name);
    }
  }

  const sections = extractSections(rawText);
  const experienceLevel = inferExperienceLevel(rawText, sections);
  const resolvedDomain =
    domain ||
    inferDomain(`${targetRole} ${interests.join(' ')} ${matchedSkills.join(' ')}`);

  return {
    name: plausibleName,
    email: emailMatch ? emailMatch[0].toLowerCase() : '',
    domain: resolvedDomain,
    experienceLevel,
    education: sections.education,
    projects: sections.projects,
    experience: sections.experience,
    claimedSkills: [...new Set(matchedSkills)],
    detectedSkills: [...new Set(matchedSkills)],
  };
};

/**
 * Uses Gemini JSON mode via shared geminiClient failover to enrich extracted resume
 * fields; falls back cleanly to deterministic extraction if unavailable.
 */
const extractResumeProfile = async (rawText, metadata = {}) => {
  const fallbackProfile = extractDeterministicProfile(rawText, metadata);

  try {
    const prompt = `You are a strict resume parser for CareerBridge AI.
Extract factual fields from the resume text enclosed in triple quotes. Do NOT invent skills or credentials not present in the resume.

Target Role: "${metadata.targetRole || 'Not specified'}"
Resume Text: """${rawText.substring(0, 6000)}"""

Return ONLY valid JSON with this exact shape:
{
  "name": "string",
  "email": "string",
  "domain": "AI/ML | Web Development | Data Science | Cybersecurity | Cloud | Software Engineering",
  "experienceLevel": "Fresher / Student | 0-1 Years | 1-3 Years | 3+ Years",
  "education": ["concise education entries"],
  "projects": ["concise project titles/summaries"],
  "experience": ["concise internship/work entries"],
  "claimedSkills": ["normalized technical skills explicitly evidenced in resume"]
}`;

    const parsed = await generateGeminiJson({
      prompt,
      temperature: 0,
      timeoutMessage: 'Gemini resume extraction timed out.',
    });

    const mergedSkills = [
      ...new Set([
        ...(Array.isArray(parsed.claimedSkills) ? parsed.claimedSkills : []),
        ...fallbackProfile.claimedSkills,
      ].map((s) => String(s).trim()).filter(Boolean)),
    ];

    return {
      name: parsed.name?.trim() || fallbackProfile.name,
      email: parsed.email?.trim()?.toLowerCase() || fallbackProfile.email,
      domain: metadata.domain || parsed.domain || fallbackProfile.domain,
      experienceLevel: parsed.experienceLevel?.trim() || fallbackProfile.experienceLevel,
      education:
        Array.isArray(parsed.education) && parsed.education.length > 0
          ? parsed.education
          : fallbackProfile.education,
      projects:
        Array.isArray(parsed.projects) && parsed.projects.length > 0
          ? parsed.projects
          : fallbackProfile.projects,
      experience:
        Array.isArray(parsed.experience) && parsed.experience.length > 0
          ? parsed.experience
          : fallbackProfile.experience,
      claimedSkills: mergedSkills,
      detectedSkills: mergedSkills,
      extractionMethod: 'gemini+deterministic',
    };
  } catch (err) {
    console.warn(`Gemini resume enrichment unavailable (${err.message}); using deterministic extraction.`);
    return { ...fallbackProfile, extractionMethod: 'deterministic' };
  }
};

/**
 * Compares resume `claimedSkills` against curated job requirements for the candidate's
 * target role / domain to tell them which skills are required to get the job.
 */
const analyzeRequiredSkillsForRole = (claimedSkills = [], targetRole = '', domain = '', jobsList = []) => {
  const roleTokens = String(targetRole || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !['developer', 'engineer', 'intern', 'junior', 'associate', 'trainee'].includes(t));

  let matchingJobs = jobsList.filter((job) => {
    const titleLower = (job.title || '').toLowerCase();
    const roleMatch = roleTokens.some((tok) => titleLower.includes(tok));
    const domainMatch = domain && (job.domain || '').toLowerCase() === domain.toLowerCase();
    return roleMatch || domainMatch;
  });

  if (matchingJobs.length === 0) {
    matchingJobs = jobsList.filter((job) => (job.domain || '').toLowerCase() === (domain || '').toLowerCase());
  }
  if (matchingJobs.length === 0) {
    matchingJobs = jobsList;
  }

  const skillCounts = new Map();
  for (const job of matchingJobs) {
    for (const skill of job.requiredSkills || []) {
      skillCounts.set(skill, (skillCounts.get(skill) || 0) + 1);
    }
    for (const skill of job.preferredSkills || []) {
      if (!skillCounts.has(skill)) {
        skillCounts.set(skill, 0.5);
      }
    }
  }

  const requiredSkills = Array.from(skillCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([skill]) => skill);

  const claimedNormalized = new Set(claimedSkills.map(normalizeSkill));
  const matchedSkills = requiredSkills.filter((skill) => claimedNormalized.has(normalizeSkill(skill)));
  const missingSkills = requiredSkills.filter((skill) => !claimedNormalized.has(normalizeSkill(skill)));

  const readinessPercentage =
    requiredSkills.length > 0 ? Math.round((matchedSkills.length / requiredSkills.length) * 100) : 0;

  return {
    targetRole,
    domain,
    requiredSkills,
    matchedSkills,
    missingSkills,
    readinessPercentage,
  };
};

module.exports = {
  cleanBufferText,
  extractPdfTextFromBuffer,
  extractDocxTextFromBuffer,
  extractResumeTextFromBuffer,
  extractPdfText,
  extractDocxText,
  extractResumeTextFromFile,
  inferExperienceLevel,
  extractResumeProfile,
  extractDeterministicProfile,
  analyzeRequiredSkillsForRole,
};
