# Brévan public demo

- Product https://brevan-os-cc26.vercel.app
- Presentation https://brevan-pitch-cc26.vercel.app
- Video https://brevan-pitch-cc26.vercel.app/demo.mp4

These are separate production deployments. The first serves the exported Next.js UI and a Vercel API gateway. PostgreSQL, the voice services and the existing demo API remain on OVH. The temporary tunnel address appears in vercel-product/api/gateway.mjs. Update it when the tunnel rotates and redeploy. Keep the public site URL in sync with the origin check. Sessions are scoped to the site domain.

To rebuild the presentation, stage only pitch/index.html, pitch/chef.png pitch/demo.mp4 and pitch/closing.mp4 in the linked brevan-pitch-cc26 project. The closing film starts at 02:24.

For the product, run npm run generate from the application root. Make a temporary subfolder under the application root with package.json, tsconfig.json, public/ and src/ excluding src/app/api. Set next.config.mjs in that temporary folder to export default {output:"export",poweredByHeader:false}. Run ../node_modules/.bin/next build --webpack there. Copy only the contents of out/ and deploy/vercel-product/ into the linked brevan-os-cc26 project directory. Verify the destination project before running vercel --prod. Never include the raw exports, local environment files or workspace state in either deployment.

Check the production URL with scripts/check_submission.py, then create a demo request, assign it, complete it, issue a quote and confirm acceptance survives a browser refresh.
