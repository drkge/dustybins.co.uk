import type { APIRoute } from "astro";
import { getDepartments, getProducts, stockedChildren } from "@/lib/catalog";
import { BUSINESS, OUR_SITES, SITE_DESCRIPTION, SITE_URL } from "@/consts";

// A plain-text index of the site for AI assistants and answer engines (https://llmstxt.org).
export const GET: APIRoute = async () => {
  const departments = await getDepartments();
  const products = await getProducts();
  const sections = departments.map((department) =>
    [
      `## [${department.title}](${SITE_URL}${department.href})`,
      "",
      ...(department.description ? [department.description, ""] : []),
      ...stockedChildren(department).map((category) => `- [${category.title}](${SITE_URL}${category.href})`),
    ].join("\n"),
  );
  const body = [
    `# ${BUSINESS.name}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## Key facts",
    "",
    `- ${BUSINESS.legalName} supplies ${products.length} bins for businesses, councils and homes across the UK, from ${BUSINESS.address.locality}, ${BUSINESS.address.region}.`,
    "- Every product page lists capacity, dimensions and options; prices are quoted on request.",
    `- Phone: ${BUSINESS.telephoneDisplay}. Email: ${BUSINESS.email}.`,
    `- Full range on one page: ${SITE_URL}/all-products/`,
    "",
    ...sections.flatMap((section) => [section, ""]),
    "## Related sites",
    "",
    ...OUR_SITES.filter((site) => !site.href.startsWith(SITE_URL)).map((site) => `- [${site.name}](${site.href}): ${site.blurb}.`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
