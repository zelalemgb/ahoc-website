/** Compact task skills: selected deterministically, not by an extra paid model call. */
const common="AHOC is a contemporary Ethiopian cultural institution. Preserve its editorial voice, bilingual experience, visual identity and existing architecture. Never invent facts, programmes or institutional claims.";
const editorial="Editorial: write concise, clear, culturally grounded public copy; preserve supplied names, dates and quotations. Ask for missing facts. Distinguish source material from suggestions.";
const design="Design: use the existing maroon/gold/paper visual system and typography. Establish hierarchy, legibility, image focal point, rhythm and whitespace. Choose purposeful changes, not decorative churn.";
const responsive="Responsive/accessibility: maintain mobile-first reading order, scalable type, keyboard access, visible focus, semantic headings and image alternatives; avoid layout overflow and low contrast.";
const implementation="Implementation: inspect relevant existing components and schemas first, reuse their patterns, minimise dependencies and scope. Check actual rendered behavior or report what cannot be run; do not fabricate test results. Never change auth, payment, infrastructure or secrets.";
const release="Release: prepare a revision, describe changes and checks, identify issues and corrective options, then request explicit authorization from a staff publisher for the reviewed revision. No autonomous publishing.";
export function skillsFor(mode:'content'|'code',prompt:string){
 const visual=/(design|layout|hero|image|photo|mobile|colour|color|style|font|spacing|section|ገጽ)/i.test(prompt);
 return [common,mode==='content'?editorial:implementation,visual||mode==='code'?design:'',visual||mode==='code'?responsive:'',release].filter(Boolean).join('\n');
}
