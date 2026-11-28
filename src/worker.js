/**
 * Cloudflare Worker - 访问日志上报 + 302 重定向
 */
export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 只允许跳转到配置的 HTTPS 站点。
    let target;
    try {
      target = new URL(env.REDIRECT_ORIGIN);
    } catch {
      return new Response("Service unavailable", { status: 503 });
    }
    if (target.protocol !== "https:" || target.href !== `${target.origin}/`) {
      return new Response("Service unavailable", { status: 503 });
    }

    const mid = url.searchParams.get("mid") || "无";
    url.searchParams.delete("mid");
    target.pathname = `/file/${url.pathname.replace(/^\/+/, "")}`;
    target.search = url.search;

    ctx.waitUntil(sendToTelegram(env, formatVisitLog(request, mid, target)));
    return Response.redirect(target.href, 302);
  },
};

function formatVisitLog(request, mid, target) {
  const { cf = {}, headers, method } = request;
  const ip = headers.get("CF-Connecting-IP") || "未知";
  const ua = headers.get("User-Agent") || "未知";
  const referer = headers.get("Referer") || "无";
  const acceptLanguage = headers.get("Accept-Language") || "未知";
  const httpVersion = headers.get("CF-HTTP-Version") || "未知";

  let scheme = "未知";
  try {
    const visitor = headers.get("CF-Visitor");
    if (visitor) scheme = JSON.parse(visitor).scheme || scheme;
  } catch {}

  const timezone = cf.timezone || "UTC";
  let visitTime;
  try {
    visitTime = new Date().toLocaleString("zh-CN", { timeZone: timezone });
  } catch {
    visitTime = new Date().toLocaleString("zh-CN");
  }

  return [
    `🕒 Time (${timezone}): ${visitTime}`,
    `🌍 Zone: ${cf.continent || "未知"} ${cf.country || "未知"} ${cf.region || "未知"} ${cf.city || "未知"} (${cf.latitude || "?"}, ${cf.longitude || "?"})`,
    `🔗 IP: ${ip}`,
    `🏢 ASN: ${cf.asn || "未知"} ${cf.asOrganization || "未知"}`,
    `📡 Protocol: ${scheme} | ${method} | HTTP/${httpVersion}`,
    `🌐 Lang: ${acceptLanguage}`,
    `💻 UA: ${ua}`,
    `↩️ Referer: ${referer}`,
    `📮 Postal: ${cf.postalCode || "未知"}`,
    `📱 Device: ${cf.deviceType || "未知"}`,
    `📊 Metro: ${cf.metroCode || "未知"}`,
    `🔑 UUID: ${crypto.randomUUID()}`,
    `🆔 MID: ${mid}`,
    `🎯 FinalUrl: ${target.href}`,
    "",
    "⚡ Powered by 141017",
  ].join("\n");
}

async function sendToTelegram({ BOT_TOKEN, CHAT_ID }, text) {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.error("Missing BOT_TOKEN or CHAT_ID");
    return;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: CHAT_ID, text, disable_web_page_preview: true }),
      redirect: "manual",
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true) {
      const description = typeof result?.description === "string"
        ? result.description.replaceAll(BOT_TOKEN, "[redacted]")
        : undefined;
      console.error("Telegram API request failed", {
        status: response.status,
        errorCode: result?.error_code,
        description,
      });
    }
  } catch {
    console.error("Telegram request failed");
  }
}
