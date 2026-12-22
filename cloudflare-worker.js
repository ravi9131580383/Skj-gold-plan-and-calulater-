// SK Jewellers — वीडियो स्टोरेज (Cloudflare Worker + R2)
// सेटअप: Worker की Settings → Bindings में R2 bucket को नाम VIDEOS से जोड़ें,
// और Settings → Variables and Secrets में Secret "UPLOAD_KEY" (आपका अपलोड पासवर्ड) डालें।
// कोई भी वीडियो देख सकता है; अपलोड/डिलीट सिर्फ़ UPLOAD_KEY से होता है।

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,HEAD,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,X-Key,Range",
  "Access-Control-Expose-Headers": "Content-Length,Content-Range,Accept-Ranges,ETag",
  "Access-Control-Max-Age": "86400",
};

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const key = decodeURIComponent(url.pathname.slice(1));
    if (!env.VIDEOS) return txt("R2 bucket VIDEOS नाम से नहीं जुड़ा", 500);
    if (!key) return txt("SKJ videos OK");
    if (!/^v\/[A-Za-z0-9_-]{4,40}\.(mp4|mov|webm|m4v|jpg)$/i.test(key)) return txt("bad key", 400);

    if (req.method === "PUT" || req.method === "DELETE") {
      if (!env.UPLOAD_KEY || req.headers.get("X-Key") !== env.UPLOAD_KEY) return txt("forbidden", 403);
      if (req.method === "DELETE") { await env.VIDEOS.delete(key); return txt("ok"); }
      const ct = req.headers.get("Content-Type") || (key.endsWith(".jpg") ? "image/jpeg" : "video/mp4");
      await env.VIDEOS.put(key, req.body, { httpMetadata: { contentType: ct, cacheControl: "public, max-age=31536000, immutable" } });
      return new Response(JSON.stringify({ ok: true, key }), { headers: { ...CORS, "Content-Type": "application/json" } });
    }

    if (req.method === "GET" || req.method === "HEAD") {
      const hasRange = req.headers.has("Range");
      const obj = await env.VIDEOS.get(key, hasRange ? { range: req.headers } : {});
      if (!obj) return txt("not found", 404);
      const h = new Headers(CORS);
      obj.writeHttpMetadata(h);
      h.set("ETag", obj.httpEtag);
      h.set("Accept-Ranges", "bytes");
      const body = req.method === "HEAD" ? null : obj.body;
      if (hasRange && obj.range) {
        let off = obj.range.offset, len = obj.range.length;
        if (obj.range.suffix !== undefined) { len = Math.min(obj.range.suffix, obj.size); off = obj.size - len; }
        if (off === undefined) off = 0;
        if (len === undefined) len = obj.size - off;
        h.set("Content-Range", `bytes ${off}-${off + len - 1}/${obj.size}`);
        h.set("Content-Length", String(len));
        return new Response(body, { status: 206, headers: h });
      }
      h.set("Content-Length", String(obj.size));
      return new Response(body, { headers: h });
    }
    return txt("method not allowed", 405);
  },
};

function txt(s, status = 200) { return new Response(s, { status, headers: CORS }); }
