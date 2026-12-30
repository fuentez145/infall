/** @type {import('next').NextConfig} */
// STATIC_SITE=1 writes plain files to out/ for the public container. Without it, `npm run start` works as usual.
export default { output: process.env.STATIC_SITE ? 'export' : undefined, poweredByHeader: false, turbopack: { root: import.meta.dirname } };
