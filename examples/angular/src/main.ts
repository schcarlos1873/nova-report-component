import { bootstrapApplication } from "@angular/platform-browser";
import { inject, provideZonelessChangeDetection } from "@angular/core";
import { provideNovaReport } from "@nova-report/angular";
import { AppComponent } from "./app/app.component";
import { AuthService } from "./app/auth.service";

bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    // padrões globais: todos os <nova-report-viewer-ng> usam este servidor e este token
    provideNovaReport(() => {
      const auth = inject(AuthService);
      return { serverUrl: auth.server, locale: "pt-BR", getToken: (ctx) => auth.token(ctx.forceRefresh) };
    }),
  ],
}).catch((e) => console.error(e));
