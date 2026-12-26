import { act, createElement, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { NovaReportViewer, type NovaReportViewerHandle } from "../src";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0));
};

function server() {
  const calls: { path: string; body: any; auth: string | null }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input)).pathname.replace(/^\/api\/v1/, "");
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : null, auth: (init?.headers as Record<string, string>)?.authorization ?? null });
    const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json" } });
    if (path.endsWith("/parameters")) return json([{ name: "empresa", type: "int", label: "Empresa", required: true }]);
    if (path.endsWith("/preview"))
      return json({ pageCount: 1, pagesSvg: ["<svg xmlns='http://www.w3.org/2000/svg'/>"], pageWidthMm: 210, pageHeightMm: 297, renderTimeMs: 5, stats: { dataMs: 1, layoutMs: 1, compileMs: 1, totalMs: 3 }, warnings: [] });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
  return calls;
}

afterEach(() => document.body.replaceChildren());

describe("<NovaReportViewer>", () => {
  it("repassa atributos, propriedades, eventos e o ref", async () => {
    const calls = server();
    const host = document.createElement("div");
    document.body.append(host);
    const ref = createRef<NovaReportViewerHandle>();
    const rendered: number[] = [];
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(NovaReportViewer, {
          ref,
          serverUrl: "http://srv",
          reportId: "r1",
          getToken: () => "tok",
          fixedParameters: { empresa: 3 },
          toolbar: ["nav", "print"],
          onRender: (d) => rendered.push(d.pageCount),
        }),
      );
    });
    await act(flush);
    const el = host.querySelector("nova-report-viewer")!;
    expect(el.getAttribute("toolbar")).toBe("nav,print");
    expect(calls.find((c) => c.path.endsWith("/preview"))!.body.parameters).toEqual({ empresa: 3 });
    expect(calls.every((c) => c.auth === "Bearer tok")).toBe(true);
    expect(rendered).toEqual([1]);
    expect(ref.current!.element).toBe(el);

    // novo objeto com o mesmo conteúdo não recarrega; conteúdo diferente recarrega
    const before = calls.length;
    await act(async () => {
      root.render(createElement(NovaReportViewer, { ref, serverUrl: "http://srv", reportId: "r1", getToken: () => "tok", fixedParameters: { empresa: 3 } }));
    });
    await act(flush);
    expect(calls.length).toBe(before);
    await act(async () => {
      root.render(createElement(NovaReportViewer, { ref, serverUrl: "http://srv", reportId: "r1", getToken: () => "tok", fixedParameters: { empresa: 4 } }));
    });
    await act(flush);
    expect(calls.at(-1)!.body.parameters).toEqual({ empresa: 4 });
    await act(async () => root.unmount());
  });
});
