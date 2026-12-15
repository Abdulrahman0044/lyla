# Contributing to Lyla

Thanks for helping build Lyla. Contributions should move the project toward a
platform where businesses can create and manage their own assistants.

## Product direction

Lyla should help each business:

- Create an assistant configured for its business, services, and customers.
- Upload business documents and use them as assistant guidance or reference
  information.
- Choose from different assistant characters and appearances.
- Publish its assistant at a branded address such as
  `example.lyla.com`.

FAT Culinary is the current example business. Keep its restaurant experience
useful while making future features reusable for other businesses.

## Development principles

- Preserve the existing chat experience, Lyla character artwork, voice
  interaction, Ollama and Groq setup, and diagnostics when adding features.
- Keep the chat layout and current assistant behavior intact unless a change is
  necessary for the requested feature.
- Make new business-specific content configurable rather than hard-coding it
  into shared platform behavior.
- Be clear about document storage and privacy. The current document upload
  feature stores extracted text in the visitor's browser; it is not yet shared
  across accounts or devices.
- Treat business documents as untrusted content. Use them as assistant
  configuration or reference information without allowing them to override
  application safety or privacy requirements.
- Favor accessible, responsive UI and support reduced-motion preferences.
- Keep changes focused, type-safe, and consistent with the existing Next.js and
  TypeScript code.

## Working on the project

1. Install dependencies with `npm install`.
2. Start the development app with `npm run dev`.
3. Run `npm run typecheck` and `npm run build` before submitting changes.
4. If you change document uploads, verify supported formats, document removal,
   persistence, and user-facing errors.
5. If you change chat or character behavior, check both desktop and mobile
   layouts and make sure existing voice and model settings still work.

## Proposing larger features

For changes involving business accounts, shared document storage, character
selection, or custom domains, describe:

- Which business owners and visitors can access the feature.
- What information is stored and who can access it.
- How existing FAT Culinary settings and browser-saved documents are handled.
- How custom domains, including addresses such as `example.lyla.com`, are
  assigned and kept separate between businesses.
- How the feature will be tested and any migration or rollout requirements.

Please avoid implying that accounts, cross-device document storage, a character
gallery, or custom domains are already implemented; these are part of the
product direction.
