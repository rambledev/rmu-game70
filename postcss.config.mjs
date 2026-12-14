// Tailwind is used only by the public site stylesheet (src/app/(site)/site.css);
// files without Tailwind directives (the backend CSS) pass through unchanged.
const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;
