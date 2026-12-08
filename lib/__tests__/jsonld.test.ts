import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import JsonLd from "@/app/components/seo/JsonLd";

describe("JsonLd", () => {
  it("can't be broken out of with a closing script tag", () => {
    const html = renderToStaticMarkup(createElement(JsonLd, { data: { name: "</script><script>alert(1)</script>" } }));
    expect(html.match(/<\/script>/g)?.length).toBe(1);
    const inner = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(JSON.parse(inner).name).toBe("</script><script>alert(1)</script>");
  });
});
