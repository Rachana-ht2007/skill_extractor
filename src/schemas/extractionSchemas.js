const SKILL_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: {
      type: 'STRING',
      description: 'Concise name of the skill, tool, technology, or competency.',
    },
    category: {
      type: 'STRING',
      description:
        'Skill category (e.g., Language, Framework, Cloud, Data, Architecture, Domain, Leadership, Communication).',
    },
    evidence_quote: {
      type: 'STRING',
      description:
        'Exact or near-verbatim quote from the job description supporting this requirement.',
    },
  },
  required: ['name', 'category', 'evidence_quote'],
  propertyOrdering: ['name', 'category', 'evidence_quote'],
}

const COMMON_SKILL_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: {
      type: 'STRING',
      description: 'Normalized name of the shared skill or competency.',
    },
    category: {
      type: 'STRING',
      description: 'Skill category (e.g., Language, Framework, Cloud, Soft Skill).',
    },
    jd_a_evidence: {
      type: 'STRING',
      description: 'Supporting quote or context from Job Description A.',
    },
    jd_b_evidence: {
      type: 'STRING',
      description: 'Supporting quote or context from Job Description B.',
    },
  },
  required: ['name', 'category', 'jd_a_evidence', 'jd_b_evidence'],
  propertyOrdering: ['name', 'category', 'jd_a_evidence', 'jd_b_evidence'],
}

export const SINGLE_EXTRACTION_SCHEMA = {
  type: 'OBJECT',
  description: 'Structured skill extraction from a single job description.',
  properties: {
    job_title: {
      type: 'STRING',
      description: 'Primary role title stated or inferred from the job description.',
    },
    company_or_domain: {
      type: 'STRING',
      description: 'Company name, organization, or industry domain.',
    },
    experience_level: {
      type: 'STRING',
      description:
        'Target seniority or experience range (e.g., Junior, Mid-Level, Senior, Staff, Lead).',
    },
    role_summary: {
      type: 'STRING',
      description: 'Concise 2-3 sentence overview of the role and core mission.',
    },
    non_negotiables: {
      type: 'ARRAY',
      description:
        'Mandatory technical skills, qualifications, and must-have requirements.',
      items: SKILL_ITEM_SCHEMA,
    },
    negotiables: {
      type: 'ARRAY',
      description:
        'Preferred, bonus, or nice-to-have technical skills and qualifications.',
      items: SKILL_ITEM_SCHEMA,
    },
    soft_skills: {
      type: 'ARRAY',
      description:
        'Interpersonal, communication, leadership, and behavioral competencies.',
      items: SKILL_ITEM_SCHEMA,
    },
  },
  required: [
    'job_title',
    'company_or_domain',
    'experience_level',
    'role_summary',
    'non_negotiables',
    'negotiables',
    'soft_skills',
  ],
  propertyOrdering: [
    'job_title',
    'company_or_domain',
    'experience_level',
    'role_summary',
    'non_negotiables',
    'negotiables',
    'soft_skills',
  ],
}

export const COMPARE_EXTRACTION_SCHEMA = {
  type: 'OBJECT',
  description: 'Structured comparison between two job descriptions (JD A and JD B).',
  properties: {
    jd_a_title: {
      type: 'STRING',
      description: 'Role title for Job Description A.',
    },
    jd_b_title: {
      type: 'STRING',
      description: 'Role title for Job Description B.',
    },
    overlap_percentage: {
      type: 'NUMBER',
      description:
        'Estimated percentage (0 to 100) of overall skill and requirement overlap between JD A and JD B.',
      minimum: 0,
      maximum: 100,
    },
    comparison_verdict: {
      type: 'STRING',
      description:
        'Concise analytical verdict summarizing alignment, seniority gaps, and key differences between the two roles.',
    },
    common_skills: {
      type: 'ARRAY',
      description: 'Skills and competencies shared by both JD A and JD B.',
      items: COMMON_SKILL_ITEM_SCHEMA,
    },
    unique_to_jd_a: {
      type: 'ARRAY',
      description: 'Skills and requirements present in JD A but absent from JD B.',
      items: SKILL_ITEM_SCHEMA,
    },
    unique_to_jd_b: {
      type: 'ARRAY',
      description: 'Skills and requirements present in JD B but absent from JD A.',
      items: SKILL_ITEM_SCHEMA,
    },
  },
  required: [
    'jd_a_title',
    'jd_b_title',
    'overlap_percentage',
    'comparison_verdict',
    'common_skills',
    'unique_to_jd_a',
    'unique_to_jd_b',
  ],
  propertyOrdering: [
    'jd_a_title',
    'jd_b_title',
    'overlap_percentage',
    'comparison_verdict',
    'common_skills',
    'unique_to_jd_a',
    'unique_to_jd_b',
  ],
}
