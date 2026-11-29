const SEARCH_STOP_WORDS = new Set([
  "na", "ni", "ya", "wa", "za", "la", "cha", "vya", "kwa", "katika", "kwenye",
  "hii", "hicho", "hivi", "ile", "hizo", "hao", "huyu", "hawa", "mimi", "wewe",
  "yeye", "sisi", "ninyi", "wao", "je", "tu", "pia", "au", "lakini", "ila",
  "basi", "sana", "zaidi", "kidogo", "ndiyo", "ndio", "sio", "si",
  "the", "a", "an", "is", "are", "to", "of", "on", "in", "at", "for", "and",
  "or", "please", "my", "me", "find", "show", "search", "tafuta", "kutafuta",
  "nionyeshe", "onyesha", "nataka", "naomba", "nipatie", "bidhaa", "products",
  "item", "items", "nunua", "kununua", "agiza", "kuagiza", "buy", "purchase"
]);

const OPTIONAL_QUALITY_WORDS = new Set([
  "nzuri", "vizuri", "bora", "safi", "poa", "good", "excellent", "great", "nice"
]);

const PRODUCT_FIELDS = ["title", "description", "category", "brand"];

function cleanToken(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getAssistantProductSearchGroups(value, getSearchTokens, expandTokens) {
  const rawTokens = typeof getSearchTokens === "function"
    ? getSearchTokens(value)
    : cleanToken(value).split(/\s+/);

  const groups = [];
  for (const raw of rawTokens || []) {
    const token = cleanToken(raw);
    if (!token || token.includes(" ") || token.length < 2 || SEARCH_STOP_WORDS.has(token)) continue;

    const aliases = typeof expandTokens === "function" ? expandTokens(token) : [];
    const group = [...new Set([token, ...(aliases || [])].map(cleanToken)
      .filter(alias => alias && !alias.includes(" ") && alias.length > 1 && !SEARCH_STOP_WORDS.has(alias)))];
    if (group.length) groups.push(group.slice(0, 8));
    if (groups.length >= 6) break;
  }
  return groups;
}

export function buildAssistantProductSearchFilter(groups, fields = PRODUCT_FIELDS) {
  if (!Array.isArray(groups) || !Array.isArray(fields)) return "";
  const tokens = [...new Set(groups.flat().map(cleanToken).filter(token =>
    token && !token.includes(" ") && token.length > 1 && !SEARCH_STOP_WORDS.has(token)
  ))].slice(0, 24);
  if (!tokens.length) return "";

  const safeFields = fields.filter(field => PRODUCT_FIELDS.includes(field));
  return safeFields.flatMap(field => tokens.map(token => field + ".ilike.%" + token + "%")).join(",");
}

export function rankAssistantProductSearchResults(products, groups, normalizeQuery, preserveOrder = false) {
  if (!Array.isArray(products) || !Array.isArray(groups) || !groups.length) return products || [];
  const normalize = typeof normalizeQuery === "function" ? normalizeQuery : cleanToken;
  const requiredGroups = groups.filter(group =>
    !group.some(token => OPTIONAL_QUALITY_WORDS.has(cleanToken(token)))
  );

  const ranked = products.map((product, index) => {
    const searchable = normalize([
      product?.title,
      product?.description,
      product?.category,
      product?.brand,
      product?.brand_name
    ].filter(Boolean).join(" "));
    const words = new Set(String(searchable || "").split(/\s+/).filter(Boolean));
    const matchedGroups = groups.reduce((count, group) =>
      count + (group.some(token => words.has(normalize(token))) ? 1 : 0), 0);
    const matchedRequiredGroups = requiredGroups.reduce((count, group) =>
      count + (group.some(token => words.has(normalize(token))) ? 1 : 0), 0);
    return { product, index, matchedGroups, matchedRequiredGroups };
  }).filter(row => requiredGroups.length
    ? row.matchedRequiredGroups === requiredGroups.length
    : row.matchedGroups > 0
  );

  if (!preserveOrder) ranked.sort((a, b) => b.matchedGroups - a.matchedGroups || a.index - b.index);
  return ranked.map(row => row.product);
}
