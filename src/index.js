export default {
  async fetch(request) {
    const { searchParams } = new URL(request.url);
    const inputUrl = searchParams.get("url");

    if (!inputUrl) {
      return new Response("Missing URL", { status: 400 });
    }

    try {
      // ✅ 1. Special API Handling for Filester.me
      if (inputUrl.includes("filester.me")) {
        try {
          const urlObj = new URL(inputUrl);
          const pathParts = urlObj.pathname.split('/');
          const fileSlug = pathParts[pathParts.length - 1];
          const origin = urlObj.origin;

          // Mimic the generatePublicViewToken() function from their JS
          const apiRes = await fetch(`${origin}/api/public/view`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/137.0.0.0',
              'Referer': inputUrl
            },
            body: JSON.stringify({ file_slug: fileSlug })
          });

          if (apiRes.ok) {
            const tokenData = await apiRes.json();
            if (tokenData && tokenData.view_url) {
              // Mimic getCdnUrl() - choosing cache1 for stability
              const finalStreamUrl = `https://cache1.filester.me${tokenData.view_url}`;
              return Response.redirect(finalStreamUrl, 302);
            }
          }
        } catch (e) {
          console.error("Filester API Method Failed, falling back to Regex");
        }
      }

      // Standard Fetch for other sites
      const res = await fetch(inputUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/137.0.0.0",
          "Referer": inputUrl
        }
      });

      const html = await res.text();
      let match = null;

      // 2. Match standard <source src="...">
      match = html.match(/<source[^>]+src="([^"]+\.(mp4|m3u8)[^"]*)"/i);

      // 3. Fallback: direct URLs
      if (!match) {
        match = html.match(/(https?:\/\/[^\s"'<>]+?\.(mp4|m3u8|vid)(\?[^"'<>]*)?)/i);
      }

      // 4. Fallback: any link with id= or file=
      if (!match) {
        match = html.match(/(https?:\/\/[^\s"'<>]+?\.(php|html|vid)\?[^"'<>]*(v=|id=|file=)[^"'<>]*)/i);
      }

      // ✅ Special handling for febbox.com
      if (!match && inputUrl.includes("febbox.com/share")) {
        match = html.match(/<iframe[^>]+src="([^"]*player[^"]+)"[^>]*>/i);
        if (!match) {
          match = html.match(/(https:\/\/[^"'<>]+\/[^"'<>]+\.mp4[^"'<>]*)/i);
        }
        if (!match) {
          match = html.match(/(https:\/\/[^"'<>]+\/get_file[^"'<>]*)/i);
        }
      }

      if (match && match[1]) {
        return Response.redirect(match[1], 302);
      }

      return new Response("Video not found", { status: 404 });

    } catch (err) {
      return new Response("Error resolving video", { status: 500 });
    }
  }
}
