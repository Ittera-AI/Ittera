/* Sample data for the /demo workspace. Everything here is illustrative. */

export const STEPS = [
  { id: "sync", label: "Sync", caption: "Pull your history in." },
  { id: "score", label: "Score", caption: "Grade a draft before you post it." },
  { id: "plan", label: "Plan", caption: "Build the week." },
  { id: "repurpose", label: "Repurpose", caption: "One idea, four formats." },
  { id: "publish", label: "Publish", caption: "Approve and ship." },
  { id: "learn", label: "Learn", caption: "See what worked." },
] as const;

export const CHANNELS = [
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
  { id: "newsletter", label: "Newsletter" },
] as const;

export const SCENARIOS = [
  { id: "launch", label: "Launch week" },
  { id: "authority", label: "Authority push" },
  { id: "ops", label: "Ops sprint" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];
export type ChannelId = (typeof CHANNELS)[number]["id"];
export type ScenarioId = (typeof SCENARIOS)[number]["id"];

export const SYNC: Record<ChannelId, { rows: { label: string; value: number }[]; insights: { label: string; value: string }[] }> = {
  linkedin: {
    rows: [
      { label: "Post history", value: 100 },
      { label: "Comments", value: 91 },
      { label: "Profile clicks", value: 74 },
    ],
    insights: [
      { label: "Peak hour", value: "Thu 08:00" },
      { label: "Best angle", value: "Operational insight" },
      { label: "Next move", value: "Turn the launch lesson into a carousel" },
    ],
  },
  x: {
    rows: [
      { label: "Threads and replies", value: 82 },
      { label: "Posting cadence", value: 87 },
      { label: "Hook archive", value: 69 },
    ],
    insights: [
      { label: "Peak hour", value: "Tue 10:30" },
      { label: "Best angle", value: "Contrarian thread" },
      { label: "Next move", value: "Split the thesis into five short posts" },
    ],
  },
  instagram: {
    rows: [
      { label: "Reels", value: 66 },
      { label: "Carousel saves", value: 79 },
      { label: "Story taps", value: 58 },
    ],
    insights: [
      { label: "Peak hour", value: "Sat 18:00" },
      { label: "Best angle", value: "Tactical carousel" },
      { label: "Next move", value: "Rework the winner into a six-slide reel" },
    ],
  },
  youtube: {
    rows: [
      { label: "Video metadata", value: 54 },
      { label: "Watch time", value: 32 },
      { label: "Clip candidates", value: 61 },
    ],
    insights: [
      { label: "Peak hour", value: "Sun 11:00" },
      { label: "Best angle", value: "Build-in-public breakdown" },
      { label: "Next move", value: "Cut one lesson into a 45-second short" },
    ],
  },
  newsletter: {
    rows: [
      { label: "Send history", value: 72 },
      { label: "Click-through", value: 48 },
      { label: "Archive themes", value: 84 },
    ],
    insights: [
      { label: "Peak hour", value: "Fri 07:30" },
      { label: "Best angle", value: "System teardown" },
      { label: "Next move", value: "Bundle the week into one email" },
    ],
  },
};

export const DRAFTS: Record<ScenarioId, { draft: string; better: string; verdict: string }> = {
  launch: {
    draft:
      "Most launches fail before distribution even begins. The problem is not the product. It is the broken content system around it.",
    better: "Launches don't stall because the product is weak. They stall because the content engine breaks.",
    verdict: "Clear promise. The first line should create urgency faster.",
  },
  authority: {
    draft:
      "Most creators do not need more ideas. They need a system that turns ideas into consistent output.",
    better: "The biggest creator bottleneck isn't ideas. It's operating without a system.",
    verdict: "Strong authority. The first line needs to stop the scroll faster.",
  },
  ops: {
    draft:
      "When consistency drops, the answer is not motivation. It is a workflow that makes publishing easier than procrastinating.",
    better: "Consistency is rarely a discipline problem. It's an operating-system problem.",
    verdict: "Good operational angle. It needs a concrete payoff up front.",
  },
};

export const PLAN: Record<ScenarioId, { bestDay: number; bestLabel: string; seed: { day: number; title: string }[]; fill: string[] }> = {
  launch: {
    bestDay: 3,
    bestLabel: "Thu 08:00",
    seed: [
      { day: 0, title: "Teaser" },
      { day: 3, title: "Launch post" },
      { day: 4, title: "Waitlist email" },
    ],
    fill: ["Behind the scenes", "Customer proof", "Launch thread", "Recap", "Q&A"],
  },
  authority: {
    bestDay: 1,
    bestLabel: "Tue 09:30",
    seed: [
      { day: 0, title: "Founder story" },
      { day: 1, title: "Thread" },
      { day: 3, title: "Newsletter" },
    ],
    fill: ["Carousel", "Opinion post", "Case study", "Short video", "Q&A"],
  },
  ops: {
    bestDay: 0,
    bestLabel: "Mon 07:45",
    seed: [{ day: 2, title: "Repurposed post" }],
    fill: ["Fast win", "Reshare winner", "Carousel", "Thread", "Recap", "Short video"],
  },
};

export const REPURPOSE: Record<ScenarioId, { source: string; hook: string; subject: string }> = {
  launch: {
    source: "Launches stall when the content engine breaks, not the product.",
    hook: "Your launch isn't the problem",
    subject: "What actually breaks a launch",
  },
  authority: {
    source: "Most creators don't need more ideas. They need a system.",
    hook: "Ideas aren't your bottleneck",
    subject: "You don't need more ideas",
  },
  ops: {
    source: "Consistency is an operating-system problem, not a discipline problem.",
    hook: "Stop blaming motivation",
    subject: "The workflow that fixed my consistency",
  },
};

export function repurposeOutputs(scenario: ScenarioId) {
  const r = REPURPOSE[scenario];
  return [
    { format: "LinkedIn post", text: `${r.source} Here's the system behind it, step by step.` },
    { format: "Carousel", text: `Slide 1: ${r.hook}. Slides 2 to 5: one step per slide. Slide 6: save this.` },
    { format: "Newsletter", text: `Subject: ${r.subject}. Opening: one story, one lesson, one link.` },
    { format: "Short video", text: `0-3s: "${r.hook}." 3-30s: show the workflow. 30-45s: one call to action.` },
  ];
}

export const QUEUE: Record<ScenarioId, { label: string; when: string; ready: boolean }[]> = {
  launch: [
    { label: "LinkedIn launch post", when: "Today 08:00", ready: true },
    { label: "X launch thread", when: "Today 09:30", ready: true },
    { label: "Instagram carousel", when: "Tomorrow 18:00", ready: false },
    { label: "Waitlist email", when: "Fri 07:30", ready: false },
  ],
  authority: [
    { label: "LinkedIn founder post", when: "Today 08:00", ready: true },
    { label: "X thread", when: "Today 09:30", ready: false },
    { label: "Instagram carousel", when: "Tomorrow 18:00", ready: false },
    { label: "Newsletter recap", when: "Fri 07:30", ready: false },
  ],
  ops: [
    { label: "Reshared winner", when: "Today 07:45", ready: true },
    { label: "Fast-win thread", when: "Today 12:00", ready: false },
    { label: "Carousel", when: "Tomorrow 18:00", ready: false },
    { label: "Weekly recap", when: "Fri 07:30", ready: false },
  ],
};

export const LEARN: Record<ChannelId, number[]> = {
  linkedin: [34, 46, 39, 74, 59, 88, 63],
  x: [28, 61, 54, 44, 69, 57, 52],
  instagram: [41, 36, 48, 63, 71, 92, 77],
  youtube: [22, 31, 27, 58, 64, 73, 80],
  newsletter: [49, 26, 22, 57, 83, 33, 29],
};

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
