'use strict';

const fs = require('fs');
const pdfParse = require('pdf-parse');
const { GoogleGenerativeAI } = require('@google/generative-ai');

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
 * Extracts and cleans text from a PDF file using `pdf-parse`.
 * @param {string} filePath
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
const extractPdfText = async (filePath) => {
  const buffer = await fs.promises.readFile(filePath);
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
  const resolvedDomain =
    domain ||
    inferDomain(`${targetRole} ${interests.join(' ')} ${matchedSkills.join(' ')}`);

  return {
    name: plausibleName,
    email: emailMatch ? emailMatch[0].toLowerCase() : '',
    domain: resolvedDomain,
    education: sections.education,
    projects: sections.projects,
    experience: sections.experience,
    claimedSkills: [...new Set(matchedSkills)],
  };
};

/**
 * Uses Gemini JSON mode (when GEMINI_API_KEY is configured) to enrich extracted resume
 * fields; falls back cleanly to deterministic extraction if unavailable.
 */
const extractResumeProfile = async (rawText, metadata = {}) => {
  const fallbackProfile = extractDeterministicProfile(rawText, metadata);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return { ...fallbackProfile, extractionMethod: 'deterministic' };
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0,
      },
    });

    const prompt = `You are a strict resume parser for CareerBridge AI.
Extract factual fields from the resume text enclosed in triple quotes. Do NOT invent skills or credentials not present in the resume.

Target Role: "${metadata.targetRole || 'Not specified'}"
Resume Text: """${rawText.substring(0, 6000)}"""

Return ONLY valid JSON with this exact shape:
{
  "name": "string",
  "email": "string",
  "domain": "AI/ML | Web Development | Data Science | Cybersecurity | Cloud | Software Engineering",
  "education": ["concise education entries"],
  "projects": ["concise project titles/summaries"],
  "experience": ["concise internship/work entries"],
  "claimedSkills": ["normalized technical skills explicitly evidenced in resume"]
}`;

    const result = await model.generateContent(prompt);
    const rawJson = result.response
      .text()
      .replace(/```json\s*/gi, '')
      .replace(/```/g, '')
      .trim();

    const parsed = JSON.parse(rawJson);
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
      extractionMethod: 'gemini+deterministic',
    };
  } catch (err) {
    console.warn(`Gemini resume enrichment unavailable (${err.message}); using deterministic extraction.`);
    return { ...fallbackProfile, extractionMethod: 'deterministic' };
  }
};

const SKILL_ALIASES = {
  js: 'javascript',
  es6: 'javascript',
  ts: 'typescript',
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  nodejs: 'node.js',
  node: 'node.js',
  expressjs: 'express.js',
  express: 'express.js',
  mongo: 'mongodb',
  mongoose: 'mongodb',
  postgres: 'postgresql',
  tailwind: 'tailwind css',
  tailwindcss: 'tailwind css',
  k8s: 'kubernetes',
  ml: 'machine learning',
  dsa: 'data structures & algorithms',
  rest: 'rest apis',
  'rest api': 'rest apis',
};

const normalizeSkillToken = (skill) => {
  const cleaned = String(skill || '').trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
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

  const claimedNormalized = new Set(claimedSkills.map(normalizeSkillToken));
  const matchedSkills = requiredSkills.filter((skill) => claimedNormalized.has(normalizeSkillToken(skill)));
  const missingSkills = requiredSkills.filter((skill) => !claimedNormalized.has(normalizeSkillToken(skill)));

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
  extractPdfText,
  extractResumeProfile,
  extractDeterministicProfile,
  analyzeRequiredSkillsForRole,
};
