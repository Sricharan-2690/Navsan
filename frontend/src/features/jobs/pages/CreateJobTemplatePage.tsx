import { useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pill } from '@/shared/ui/Pill';
import { cn } from '@/shared/ui/cn';
import { CreateJobDraftStep } from '@/features/jobs/createjob/components/CreateJobDraftStep';
import {
  emptyDraft,
  inferOnboarding,
  inferSalary,
  inferYears,
  isoPlusDays,
  todayIso,
} from '@/features/jobs/createjob/draftHelpers';
import type { Draft, EmploymentType, WorkType } from '@/features/jobs/createjob/draftTypes';

type Phase = 'pick' | 'draft';

type Category =
  | 'Engineering'
  | 'Design'
  | 'Product'
  | 'Sales'
  | 'Customer Success'
  | 'Operations'
  | 'Marketing';

type Template = {
  id: string;
  title: string;
  category: Category;
  seniority: string;
  blurb: string;
  coreSkills: string[];
  niceToHave: string[];
  toolProficiencies?: string[];
  softSkills?: string[];
  evaluationWeights: { technical: number; communication: number; cultural: number; domain: number };
  threshold: number;
  stage2Questions: string[];
  workType: WorkType;
  employmentType: EmploymentType;
  description: string;
};

const TEMPLATES: Template[] = [
  {
    id: 'senior-backend',
    title: 'Senior Backend Engineer',
    category: 'Engineering',
    seniority: 'Senior',
    blurb: 'Distributed systems, payments, and Go services at scale.',
    coreSkills: ['Go', 'Postgres', 'Distributed systems', 'Payments', 'Kafka', 'AWS'],
    niceToHave: ['Open source contributions', 'gRPC experience'],
    toolProficiencies: ['Datadog', 'Terraform'],
    softSkills: ['Ownership', 'Clear written communication'],
    evaluationWeights: { technical: 9, communication: 7, cultural: 6, domain: 8 },
    threshold: 78,
    stage2Questions: [
      'Walk us through a payments or distributed system you owned end-to-end. What were the hardest tradeoffs?',
      'Describe a production incident you led. What did you change in the system afterwards?',
      'How do you decide between strong consistency and eventual consistency for a new service?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'You will design and ship core backend services that move money and power our platform. Expect to own services end-to-end, from API design and data modeling through production rollout, observability, and on-call. We work in Go on top of Postgres and Kafka, deployed on AWS.\n\nWe are looking for engineers who are deeply opinionated about reliability, idempotency, and clean service boundaries. You should be comfortable reasoning about consistency tradeoffs, designing for failure, and pulling the right tool for the job rather than reaching for a default.\n\nIn your first quarter you will own at least one critical service, lead an architecture review, and partner with product to scope a payments-adjacent capability.',
  },
  {
    id: 'senior-frontend',
    title: 'Senior Frontend Engineer',
    category: 'Engineering',
    seniority: 'Senior',
    blurb: 'React, Next.js, TypeScript, and design systems built to last.',
    coreSkills: ['React', 'Next.js', 'TypeScript', 'GraphQL', 'JavaScript'],
    niceToHave: ['Design systems experience', 'Accessibility expertise'],
    toolProficiencies: ['Storybook', 'Figma'],
    softSkills: ['Design empathy', 'Strong written communication'],
    evaluationWeights: { technical: 9, communication: 7, cultural: 7, domain: 7 },
    threshold: 76,
    stage2Questions: [
      'Tell us about a design system or shared component library you helped build. How did you keep it from rotting?',
      'Walk us through a frontend performance issue you debugged. What was the root cause?',
      'How do you balance pixel-perfect fidelity with shipping velocity on a fast-moving team?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'You will own significant surfaces of our product UI, partnering closely with design and product to ship interfaces that feel inevitable. We invest heavily in our component library and design tokens, and expect senior engineers to set the bar for both craft and architecture.\n\nThe stack is React with Next.js, TypeScript end-to-end, and a token-driven design system. You should be fluent with modern React patterns, comfortable in the type system, and care about accessibility and performance as first-class concerns.\n\nWe are looking for someone who treats the frontend as a product, not just an output of design — and who can mentor mid-level engineers along the way.',
  },
  {
    id: 'staff-fullstack',
    title: 'Staff Full-stack Engineer',
    category: 'Engineering',
    seniority: 'Staff',
    blurb: 'Cross-stack technical leadership, system design, and mentorship.',
    coreSkills: ['TypeScript', 'Node.js', 'React', 'Postgres', 'AWS', 'Distributed systems'],
    niceToHave: ['Public technical writing', 'Hiring panel experience'],
    toolProficiencies: ['Terraform', 'Kubernetes'],
    softSkills: ['Technical leadership', 'Mentorship'],
    evaluationWeights: { technical: 10, communication: 8, cultural: 7, domain: 8 },
    threshold: 82,
    stage2Questions: [
      'Describe a multi-quarter technical bet you led. How did you align the team and measure success?',
      'Tell us about an engineer you helped grow into a senior role. What did you do differently from what a manager would?',
      'When you join a new codebase, how do you decide what to leave alone versus what to rewrite?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'As a staff engineer you will set technical direction across both our backend and frontend systems, partner with engineering managers on quarterly planning, and mentor a small group of senior engineers. You will spend roughly half your time writing code on the highest-leverage problems and half pulling other people forward.\n\nThe stack spans TypeScript on Node and React, Postgres, and AWS infrastructure managed in Terraform. You should be comfortable moving between system design documents, deep code review, and incident command.\n\nWe value staff engineers who lead through influence rather than authority, write clearly, and treat code review as a teaching opportunity.',
  },
  {
    id: 'product-designer',
    title: 'Product Designer',
    category: 'Design',
    seniority: 'Senior',
    blurb: 'End-to-end product design, design systems, and customer research.',
    coreSkills: ['Figma', 'Design systems', 'Interaction design', 'User research', 'Prototyping'],
    niceToHave: ['Motion design', 'Front-end fluency'],
    toolProficiencies: ['Figma', 'Notion', 'Dovetail'],
    softSkills: ['Storytelling', 'Cross-functional collaboration'],
    evaluationWeights: { technical: 6, communication: 8, cultural: 8, domain: 9 },
    threshold: 74,
    stage2Questions: [
      'Walk us through a recent project end-to-end — how did you frame the problem, and what did you cut?',
      'Tell us about a piece of feedback that changed your design. How did you decide it was right?',
      'How do you collaborate with engineers on the messy middle of a design, before everything is locked?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'You will own the end-to-end design of major product surfaces, from early discovery and customer interviews through high-fidelity craft and engineering handoff. We expect designers to write, prototype, and partner deeply with product and engineering throughout.\n\nOur design culture is opinionated about craft. You should care about typography, motion, and the small details that make interfaces feel calm and confident. You should also be comfortable defending decisions with research and data when it matters.\n\nWe are a Figma-first team building on a shared design system, and we want designers who improve the system as they build inside it.',
  },
  {
    id: 'product-manager',
    title: 'Product Manager',
    category: 'Product',
    seniority: 'Mid',
    blurb: 'Discovery, prioritization, and tight cross-functional delivery.',
    coreSkills: ['Product discovery', 'Prioritization', 'Roadmapping', 'Analytics', 'User research'],
    niceToHave: ['SQL', 'B2B SaaS background'],
    toolProficiencies: ['Linear', 'Amplitude', 'Figma'],
    softSkills: ['Written communication', 'Stakeholder management'],
    evaluationWeights: { technical: 6, communication: 9, cultural: 8, domain: 8 },
    threshold: 72,
    stage2Questions: [
      'Tell us about a feature you killed or delayed. How did you decide, and how did you communicate it?',
      'Walk us through how you prioritized your roadmap last quarter. What changed mid-quarter?',
      'Describe a customer insight that surprised you. How did it show up in shipped product?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'You will own the roadmap for one of our core product areas, partnering with a designer and a small engineering team to ship outcomes that move the business. Expect to spend time talking to customers, instrumenting product analytics, and writing clear specs that a team can execute against.\n\nWe are looking for product managers who lead with curiosity and judgment, not process. You should be comfortable saying no, comfortable shipping smaller, and comfortable holding the bar for quality even under deadline pressure.\n\nThe ideal candidate has shipped meaningful B2B SaaS surface area and can show their work — written documents, decisions, and the outcomes that followed.',
  },
  {
    id: 'sdr',
    title: 'Sales Development Representative',
    category: 'Sales',
    seniority: 'Junior',
    blurb: 'Outbound prospecting, qualification, and CRM hygiene.',
    coreSkills: ['Outbound prospecting', 'Cold outreach', 'Qualification', 'CRM hygiene', 'Sales tooling'],
    niceToHave: ['B2B SaaS exposure', 'Multilingual'],
    toolProficiencies: ['Salesforce', 'Outreach', 'LinkedIn Sales Navigator'],
    softSkills: ['Resilience', 'Coachability', 'Clear written communication'],
    evaluationWeights: { technical: 4, communication: 10, cultural: 9, domain: 6 },
    threshold: 68,
    stage2Questions: [
      'Walk us through your highest-performing outbound sequence. What made it work?',
      'Tell us about a quarter you missed quota. What did you change the next quarter?',
      'How do you decide a lead is qualified versus just warm? Talk us through your last five.',
    ],
    workType: 'Onsite',
    employmentType: 'Full-time',
    description:
      'You will be the first conversation many prospects have with our company. You will run outbound campaigns, qualify inbound leads, and book meetings for our account executives. We measure success in pipeline created and meetings held — and we invest heavily in your training so you can hit those numbers.\n\nWe are looking for people who are coachable, gritty, and clear writers. You should be comfortable being told no many times in a day and curious enough to keep iterating on what you say next.\n\nWe will pair you with a senior AE for mentorship, give you a clear path to a closing role, and expect strong performers to promote inside 12 to 18 months.',
  },
  {
    id: 'csm',
    title: 'Customer Success Manager',
    category: 'Customer Success',
    seniority: 'Mid',
    blurb: 'Retention, expansion, and structured onboarding for B2B accounts.',
    coreSkills: ['Account management', 'Onboarding', 'Retention', 'Expansion', 'QBRs'],
    niceToHave: ['Technical fluency', 'B2B SaaS experience'],
    toolProficiencies: ['Gainsight', 'Salesforce', 'Notion'],
    softSkills: ['Empathy', 'Executive communication'],
    evaluationWeights: { technical: 5, communication: 10, cultural: 8, domain: 7 },
    threshold: 72,
    stage2Questions: [
      'Tell us about an account you saved from churning. What did you actually do, week by week?',
      'Walk us through how you structure an onboarding for a new mid-market customer.',
      'Describe a tough conversation with an executive sponsor. How did you prepare?',
    ],
    workType: 'Hybrid',
    employmentType: 'Full-time',
    description:
      'You will own a portfolio of mid-market customers from kickoff through renewal and expansion. Expect a healthy mix of structured onboarding, executive QBRs, day-to-day enablement, and renewal forecasting. The role rewards people who run their book like a PM runs a roadmap.\n\nWe are looking for CSMs who lead with the customer outcome, not the SaaS playbook. You should be comfortable in technical conversations, calm in escalations, and proactive about identifying expansion before the customer asks.\n\nYou will work closely with sales, product, and support, and you will have meaningful input into our roadmap based on what you hear from accounts.',
  },
  {
    id: 'data-engineer',
    title: 'Data Engineer',
    category: 'Engineering',
    seniority: 'Mid',
    blurb: 'SQL, dbt, Airflow, and Snowflake — modeling data the org can trust.',
    coreSkills: ['SQL', 'dbt', 'Airflow', 'Snowflake', 'Python'],
    niceToHave: ['Streaming pipelines', 'Data quality frameworks'],
    toolProficiencies: ['dbt Cloud', 'Airflow', 'Snowflake'],
    softSkills: ['Stakeholder communication', 'Documentation'],
    evaluationWeights: { technical: 9, communication: 7, cultural: 7, domain: 8 },
    threshold: 74,
    stage2Questions: [
      'Walk us through a dbt project you owned. How did you structure models, tests, and documentation?',
      'Tell us about a data incident — bad numbers in a dashboard. How did you diagnose and prevent recurrence?',
      'How do you partner with analysts and PMs to decide what belongs in the warehouse versus a one-off query?',
    ],
    workType: 'Remote',
    employmentType: 'Full-time',
    description:
      'You will build and maintain the data models the rest of the company depends on. We run Snowflake as our warehouse, dbt for transformations, and Airflow for orchestration. Your work will directly shape how product, finance, and go-to-market teams answer their hardest questions.\n\nWe value data engineers who treat models like products: well-named, well-tested, well-documented, and easy to trust. You should be comfortable in SQL at depth, fluent in Python where it counts, and opinionated about data quality.\n\nThe team is small and high-leverage. Expect to own meaningful surface area within your first quarter and to set patterns the rest of the data org will adopt.',
  },
];

const ALL_CATEGORIES: Category[] = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Customer Success',
  'Operations',
  'Marketing',
];

function draftFromTemplate(t: Template): Draft {
  const base = emptyDraft();
  const salary = inferSalary(t.seniority, 'INR');
  return {
    ...base,
    title: t.title,
    department: t.category,
    location: '',
    workType: t.workType,
    employmentType: t.employmentType,
    seniority: t.seniority,
    requiredExperienceYears: inferYears(t.seniority),
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryCurrency: 'INR',
    openingDate: todayIso(),
    closingDate: isoPlusDays(45),
    coreSkills: t.coreSkills,
    niceToHave: t.niceToHave,
    toolProficiencies: t.toolProficiencies ?? [],
    softSkills: t.softSkills ?? [],
    skillMatching: 'flexible',
    evalTechnical: t.evaluationWeights.technical,
    evalCommunication: t.evaluationWeights.communication,
    evalCulturalFit: t.evaluationWeights.cultural,
    evalDomain: t.evaluationWeights.domain,
    threshold: t.threshold,
    disqualifiers: [],
    onboardingTraining: inferOnboarding(t.seniority),
    stage2Questions: t.stage2Questions,
    description: t.description,
  };
}

export function CreateJobTemplatePage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('pick');
  const [selected, setSelected] = useState<Template | null>(null);
  const [filter, setFilter] = useState<Category | 'all'>('all');

  const availableCategories = useMemo<Category[]>(() => {
    const used = new Set(TEMPLATES.map((t) => t.category));
    return ALL_CATEGORIES.filter((c) => used.has(c));
  }, []);

  const visible = useMemo(
    () => (filter === 'all' ? TEMPLATES : TEMPLATES.filter((t) => t.category === filter)),
    [filter],
  );

  if (phase === 'draft' && selected) {
    return (
      <CreateJobDraftStep
        initialDraft={draftFromTemplate(selected)}
        onBack={() => {
          setSelected(null);
          setPhase('pick');
        }}
        backLabel="Pick a different template"
      />
    );
  }

  function pick(t: Template) {
    setSelected(t);
    setPhase('draft');
  }

  return (
    <div className="max-w-5xl px-10 py-10">
      <button
        type="button"
        onClick={() => navigate('/jobs/create')}
        className="tb-focus mb-6 text-[13px] text-muted hover:text-ink"
      >
        ← Choose a different start
      </button>

      <div className="mb-1 text-[12px] font-medium uppercase tracking-wider text-muted-2">
        Use a template
      </div>
      <h1 className="text-[28px] font-semibold tracking-tight text-ink">Pick a starting template</h1>
      <p className="mt-2 max-w-xl text-[13px] text-muted">
        Curated specs for common roles. Pick one and edit anything before publishing.
      </p>

      <div className="mt-6 mb-5 flex flex-wrap gap-1 rounded-md border border-line bg-surface-2 p-0.5 w-fit">
        <FilterChip label="All" active={filter === 'all'} onClick={() => setFilter('all')} />
        {availableCategories.map((c) => (
          <FilterChip key={c} label={c} active={filter === c} onClick={() => setFilter(c)} />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((t) => (
          <TemplateTile key={t.id} template={t} onPick={() => pick(t)} />
        ))}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'tb-focus inline-flex items-center rounded px-2.5 py-1 text-[12.5px] font-medium transition',
        active ? 'bg-surface text-ink shadow-sm' : 'bg-transparent text-muted hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}

function TemplateTile({ template, onPick }: { template: Template; onPick: () => void }) {
  const remaining = Math.max(0, template.coreSkills.length - 4);
  const visibleSkills = template.coreSkills.slice(0, 4);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPick();
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPick}
      onKeyDown={onKey}
      className="tb-focus group flex cursor-pointer flex-col rounded-md border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent-line hover:shadow-md"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <Pill tone="neutral">{template.category}</Pill>
        <span className="text-[11px] uppercase tracking-wider text-muted-2">
          {template.seniority}
        </span>
      </div>

      <div className="text-[16px] font-semibold text-ink">{template.title}</div>
      <p className="mt-1 line-clamp-2 text-[13px] text-muted">{template.blurb}</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {visibleSkills.map((skill) => (
          <span
            key={skill}
            className="rounded-sm bg-surface-2 px-2 py-0.5 text-[11px] text-ink"
          >
            {skill}
          </span>
        ))}
        {remaining > 0 && (
          <span className="rounded-sm bg-surface-2 px-2 py-0.5 text-[11px] text-muted-2">
            +{remaining} more
          </span>
        )}
      </div>
    </div>
  );
}
