export default {
  async fetch(request) {
    const { searchParams } = new URL(request.url);
    const inputUrl = searchParams.get("url");

    if (!inputUrl) {
      return new Response("Missing URL", { status: 400 });
    }

    try {
      const res = await fetch(inputUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
          "Referer": inputUrl
        }
      });

      const html = await res.text();
      let match = null;

      // ✅ 1. Special handling for filester.me (Priority)
      // Matches: https://cache1.filester.me/v/... or similar
      match = html.match(/https?:\/\/cache\d+\.filester\.me\/v\/[a-zA-Z0-9.\-_|]+/i);

      // 2. Match standard <source src="...">
      if (!match) {
        match = html.match(/<source[^>]+src="([^"]+\.(mp4|m3u8)[^"]*)"/i);
      }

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
        // Try to find iframe with mp4 or player
        match = html.match(/<iframe[^>]+src="([^"]*player[^"]+)"[^>]*>/i);

        // Try to find obfuscated video URLs in JSON or JS inside the page
        if (!match) {
          match = html.match(/(https:\/\/[^"'<>]+\/[^"'<>]+\.mp4[^"'<>]*)/i);
        }

        // Last fallback for febbox-style dynamic embed links
        if (!match) {
          match = html.match(/(https:\/\/[^"'<>]+\/get_file[^"'<>]*)/i);
        }
      }

      // Extract the link from match (Filester regex returns match[0], others return match[1])
      const finalUrl = match ? (match[1] ? match[1] : match[0]) : null;

      if (finalUrl) {
        return Response.redirect(finalUrl, 302);
      }

      return new Response("Video not found", { status: 404 });

    } catch (err) {
      return new Response("Error resolving video", { status: 500 });
    }
  }
}
