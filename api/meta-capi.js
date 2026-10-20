import { createHash } from 'node:crypto';

// Version de la Graph API Meta — à mettre à jour ici seulement.
const GRAPH_API_VERSION = 'v24.0';

// SHA-256 d'une valeur déjà normalisée ; undefined si vide (Meta ignore les champs absents).
function sha256(value) {
  if (!value) return undefined;
  return createHash('sha256').update(value).digest('hex');
}

function norm(value) {
  return String(value || '').trim().toLowerCase();
}

// Téléphone : chiffres seulement, préfixe 1 (Canada/É.-U.) si 10 chiffres.
function normPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 10 ? '1' + digits : digits;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const pixelId = process.env.META_PIXEL_ID;
  const token   = process.env.META_CAPI_TOKEN;
  if (!pixelId || !token) {
    console.error('[CAPI] META_PIXEL_ID ou META_CAPI_TOKEN manquant');
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  const { eventId, url, email, phone, firstName, lastName, fbp, fbc } = req.body || {};
  if (!eventId) return res.status(400).json({ error: 'Missing eventId' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();

  const userData = {
    em: sha256(norm(email)),
    ph: sha256(normPhone(phone)),
    fn: sha256(norm(firstName)),
    ln: sha256(norm(lastName)),
    st: sha256('qc'),
    country: sha256('ca'),
    external_id: sha256(norm(email)),
    client_ip_address: ip || undefined,
    client_user_agent: req.headers['user-agent'] || undefined,
    fbp: fbp || undefined,
    fbc: fbc || undefined,
  };

  const body = {
    data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      // URL exacte de la page (utilisée par les conversions personnalisées)
      event_source_url: url || req.headers.referer || '',
      action_source: 'website',
      user_data: userData,
    }],
  };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;

  try {
    const resp = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      }
    );
    const result = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.error('[CAPI]', resp.status, JSON.stringify(result.error || result));
      return res.status(502).json({ error: 'Meta API error' });
    }
    console.log('[CAPI] Lead', eventId, 'events_received:', result.events_received);
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('[CAPI] fetch error:', err);
    return res.status(502).json({ error: 'Meta API unreachable' });
  }
}
