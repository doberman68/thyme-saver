/**
 * "Send to Thyme Saver" bookmarklet. It runs on the recipe page the user already has open,
 * so sites that block our reader still work: it posts that page's HTML to /api/import in a
 * new tab. A form post (not fetch) avoids the recipe site's CORS and opener rules.
 * To keep the upload small on phones it sends only the recipe data (JSON-LD, microdata,
 * plugin recipe cards, canonical and og tags), or the whole page if it finds none.
 */
export function bookmarkletCode(origin: string): string {
  const js = `(()=>{const f=document.createElement('form');f.method='POST';f.action='${origin}/api/import';f.target='_blank';f.acceptCharset='utf-8';const a=(n,v)=>{const i=document.createElement('input');i.type='hidden';i.name=n;i.value=v;f.appendChild(i)};a('url',location.href);const q=s=>[...document.querySelectorAll(s)].map(e=>e.outerHTML).join('');const h=q('link[rel=canonical],meta[property^="og:"],script[type="application/ld+json"]'),c=q('[itemtype*="schema.org/Recipe"],.wprm-recipe,.tasty-recipes,.mv-create-card,.jetpack-recipe,.ingredients-list,.o-Ingredients__m-Body');a('html',/ld\+json|itemtype/.test(h+c)?'<html><head>'+h+'</head><body>'+c+'</body></html>':document.documentElement.outerHTML);document.body.appendChild(f);f.submit();f.remove()})()`;
  return `javascript:${encodeURIComponent(js)}`;
}
