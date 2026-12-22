# Staff workspace acceptance notes — December 22, 2026

## Hosted staging observations reported directly by Zelalem
These are the user's observations on the deployed `435d4fa5` build, not independently repeated tests by the developer of the section editor. Staging only; no separate public app changes.

### Manual CMS
- Event creation, saved-draft edit/reload, publication, staging listing and detail, and recoverable Trash cleanup worked.
- Create form stayed open after Save Draft even though it created the record, inviting accidental duplicate attempts. Event detail displayed title, summary and body; saved date and venue were not visible.
- Exact key `home.featured.emptyBlurb` saved a private draft, rendered the changed copy and linked to the CMS record. Revert to published restored the original after reload; immediately after successful revert the form still displayed the test value.
- Read-only native CMS checks loaded the existing Gallery and Visit records.
- User reports test event and text draft cleaned up, pre-existing title draft preserved.

### Agent and preview
- Combined text/two-column/custom-palette request was not fulfilled. Agent said one change type per turn and custom layout/palette needed coding mode. It referenced an existing title draft (“Coming soon”) without distinguishing it from published preview (“Programme to be announced”).
- First Codex proposal (hero type size and padding) did not produce a candidate after Validate; validator displayed “Only known numeric design values may change” while status stayed “Validating the coding proposal...”.
- A narrower desktop hero-card padding change 32px to 33px automatically produced an unpublished candidate despite the agent saying it could not run the validator/preview. The four English/Amharic desktop/mobile views loaded; review counter reached 4/4; Publish became enabled. User closed without publishing. Published design unchanged; candidate remains reopenable. This verifies constrained numeric-token preview/review/close only, not arbitrary layout/palette redesign or publication.
- Studio selector changed composer context correctly; switching language inside the preview iframe displayed Amharic but left composer context English.
- In the mobile preview no visible main navigation/menu control was observed; section and footer links existed. Sticky dark header logo looked low contrast over dark footer.

## Current isolated improvement
The section manager groups actual existing records and settings by page/section, loads the selected locale's latest saved content, labels drafts and separately displays differing published text, and opens the same native Payload editor within the section. It introduces no new database fields or content writes, keeps original save/preview/publish/revision/trash mechanics and retains access to the native dashboard. Staff can refresh the record list without reopening a record. The studio remains mounted when editing content.

This pass does not claim to resolve the observed create-screen/revert refresh, event date/venue rendering, agent multi-change or validator messaging, responsive navigation/contrast or iframe-language context issues. Those are separate follow-up acceptance criteria; no hosted content, current design candidate, or deployment was changed.
