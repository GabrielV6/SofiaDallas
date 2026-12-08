// Calls to the secure backend (Supabase Edge Function "fragmento-api").
import { formatPrice } from "./util.js";

export function backendReady(site) {
  return /^https:\/\//.test(site?.backend?.apiUrl || "");
}

export async function sendRequest(site, payload, { timeoutMs = 25000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = { "Content-Type": "application/json" };
  if (site.backend.supabaseAnonKey) headers.apikey = site.backend.supabaseAnonKey;
  try {
    const r = await fetch(site.backend.apiUrl, { method: "POST", headers, body: JSON.stringify(payload), signal: ctrl.signal });
    let data = {};
    try { data = await r.json(); } catch { /* non JSON error page */ }
    if (!r.ok || !data.ok) {
      const err = new Error(data.error || "No pudimos registrar tu solicitud. Probá de nuevo en unos minutos.");
      err.fields = data.fields || null;
      err.code = data.code || r.status;
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("La conexión tardó demasiado. Revisá tu internet y probá de nuevo.");
    if (e instanceof TypeError) throw new Error("No hay conexión con el servidor. Probá de nuevo en unos minutos.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// Number that receives orders by WhatsApp (sent by the customer from her own WhatsApp: free and official).
export function ordersWhatsApp(site) {
  return site?.orders?.whatsapp || site?.contact?.whatsapp || "";
}

// Message the customer sends by WhatsApp. items: [{ name, qty, unitPrice }]
export function orderText(site, items, total, contact, orderNumber = "") {
  const o = site.orders;
  const head = [
    orderNumber ? `Hola ${site.brand.name}! Te envío mi pedido *${orderNumber}*:` : `Hola ${site.brand.name}! Quiero hacer este pedido:`,
    ...items.map((i) => `• ${i.qty} × ${i.name} (${formatPrice(i.unitPrice, o)})`),
    `Importe estimado: ${formatPrice(total, o)}`,
  ];
  const who = [
    contact?.name ? `Nombre: ${contact.name}` : "",
    contact?.phone ? `Teléfono: ${contact.phone}` : "",
    contact?.email ? `Email: ${contact.email}` : "",
    contact?.comments ? `Comentarios: ${contact.comments}` : "",
  ].filter(Boolean);
  return [...head, ...(who.length ? ["", ...who] : [])].join("\n");
}

export function cartItems(lines) {
  return lines.map((l) => ({ name: l.product.name, qty: l.qty, unitPrice: Number(l.product.price) || 0 }));
}

export function waitlistText(site, productName, contact) {
  return [
    `Hola ${site.brand.name}! Me interesa la pieza *${productName}*, que figura agotada. ¿Me avisan si vuelve a haber?`,
    contact?.name ? `Nombre: ${contact.name}` : "",
    contact?.phone ? `Teléfono: ${contact.phone}` : "",
    contact?.email ? `Email: ${contact.email}` : "",
    contact?.comments ? `Comentario: ${contact.comments}` : "",
  ].filter(Boolean).join("\n");
}
