# Imported design reference and security notes

The Taste, Vercel, and Playwright skill documents were fetched with the `npx skills` installer on 2026-12-03. The Awesome DESIGN.md repository was reviewed from a shallow source clone. Only static Markdown guidance or source pointers were added; no package code was installed into Daymark.

## Taste Skill

Source: [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill), skill name `design-taste-frontend`.

The installer's trust report marked the full package **Critical Risk**, citing command execution, external downloads, and indirect prompt injection; it also named `library/sites.json` and two external domains. The downloaded skill folder did not contain `library/sites.json`. To keep the useful design guidance while limiting unnecessary code and asset weight, this repo contains `SKILL.md` and its `references/` documents, but omits bundled scripts, binaries, and asset libraries. I also removed the command-based Stop hook from the copied frontmatter. None of the downloaded scripts were run.

## Web Design Guidelines

Source: [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines), skill name `web-design-guidelines`.

The installer reported Safe / Low Risk. Its `SKILL.md` and pinned `references/command.md` are included. The reference directs reviewers to use the bundled rules without fetching replacements from the network. The bundled rules match the upstream pinned SHA-256 after normalizing Windows line endings: `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`.

## Security review status

The downloaded guidance files contain no executable code. The Vercel skill is static review guidance. Taste Skill's executable hook, scripts, and assets were excluded as recorded above.

`awesome-design-md` is a collection of 134 DESIGN.md files, not a runnable skill. Its Markdown corpus has no bundled scripts or binaries, and a static scan found no common prompt-override or secret-exfiltration phrases. However, individual files identify the separate getdesign.md license. That license prohibits public redistribution of the DESIGN.md files; this Daymark repository is public for GitHub Pages. The collection is therefore referenced by link only and its documents are not copied here.

`playwright-cli` is a browser automation tool with a companion skill, not guidance-only software. The installer reported Safe / 0 Socket alerts / Medium Risk (one W011 indirect prompt-injection issue: page-provided content can be read by an agent). [GitHub currently lists no published advisories](https://github.com/microsoft/playwright-cli/security/advisories). The local copy is documentation only; `allowed-tools` has been removed, and the Playwright CLI package/binary and browser session were not installed or run. Its examples describe actions that can write files, cookies, local/session storage, or interact with pages; none are authorized by this repo's design instructions.

The Playwright W011 review is available at [skills.sh](https://skills.sh/microsoft/playwright-cli/playwright-cli/security/snyk). The Awesome DESIGN.md source is [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md); its file-level [license](https://getdesign.md/license) prohibits public redistribution of the catalog documents.

**Status: cleared for this redesign by the user on 2026-12-03.** Taste Skill's critical installer warning and Playwright's medium page-content risk remain as source risks; the user authorized applying the reviewed static guidance, not executing its code or mutating browser state. The brand-design catalog remains link-only because of its redistribution terms. The static checks performed here cannot guarantee that arbitrary text cannot contain prompt injection. Reassess if the skill sources change; do not install or run their tooling as part of ordinary design work.
