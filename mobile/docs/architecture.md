# Architecture — Ionic + Angular

Source of truth for where files go and how they are named. Applies to humans and AI agents.

## Folder structure

```text
src/app/
  app.routes.ts
  api/                      # ALL HTTP + ALL API types. No exceptions.
    auth.api.ts
    auth.types.ts
    profile.api.ts
    profile.types.ts
  core/                     # app-wide infrastructure, single instance
    config/       api.config.ts
    guards/       auth.guard.ts
    interceptors/ auth-token.interceptor.ts
    services/     storage.service.ts, toast.service.ts, camera.service.ts
    models/       user.model.ts          # truly global models only
  shared/                   # reused by 2+ features
    components/   app-header.component.ts
    directives/  pipes/  utils/
  features/
    tabs/                   # navigation shell only
      tabs.routes.ts  tabs.page.ts
    profile/
      profile.routes.ts
      profile.page.ts
      components/           # used only by this feature
        profile-form.component.ts
        avatar-editor.component.ts
src/theme/                  # see styling_guide.md
```

Each `.page.ts` / `.component.ts` has sibling `.html`, `.scss`, and `.spec.ts` files. They are omitted above for readability; always create all four.

## Placement rules

Apply in order:

1. Does it make HTTP calls, or is it a request/response type? → `api/<feature>.api.ts` or `api/<feature>.types.ts`. **Never inside a feature folder.**
2. Is it used by only one feature? → inside that feature (`features/<feature>/components/` for UI).
3. Is it reusable UI, a pipe, a directive, or a pure helper used by 2+ features? → `shared/`.
4. Is it app-wide infrastructure (guard, interceptor, device/storage/toast service, global model)? → `core/`.
5. Otherwise, keep it in the owning feature.

Do not create a folder to hold a single file. Do not create `misc/`, `helpers/`, `common/`, or `data/`.

## Naming

| Kind | Pattern |
|---|---|
| Page | `profile.page.ts` |
| Component | `profile-form.component.ts` |
| API | `profile.api.ts` |
| API types | `profile.types.ts` |
| Global model | `user.model.ts` |
| Service | `storage.service.ts` |
| Guard | `auth.guard.ts` |
| Interceptor | `auth-token.interceptor.ts` |
| Routes | `profile.routes.ts` |

Names must be explicit. No `utils2.ts`, `helper.ts`, `data.service.ts`, `general.component.ts`.

## Pages are thin

A page may: render the screen, hold form/view state, call an API or service, navigate, coordinate its local components.

A page must not: call `HttpClient` directly, hold heavy transformation logic, or duplicate a UI block that should be a component.

## Canonical example — the `profile` feature

**`api/profile.types.ts`**

```ts
export interface Profile {
  id: string;
  name: string;
  avatarUrl?: string;
}

export interface UpdateProfileRequest {
  name?: string;
}
```

**`api/profile.api.ts`** — one file per feature, transport concerns only.

```ts
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Profile, UpdateProfileRequest } from './profile.types';

@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/profile`;

  get(): Observable<Profile> {
    return this.http.get<Profile>(this.baseUrl);
  }

  update(payload: UpdateProfileRequest): Observable<Profile> {
    return this.http.patch<Profile>(this.baseUrl, payload);
  }
}
```

Return typed observables. Never `any`.

**`features/profile/profile.page.ts`**

```ts
import { Component, inject, signal } from '@angular/core';
import { IonContent, IonHeader, IonSpinner, IonTitle, IonToolbar }
  from '@ionic/angular/standalone';
import { ProfileApi } from '../../api/profile.api';
import { Profile } from '../../api/profile.types';
import { ProfileFormComponent } from './components/profile-form.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    IonContent, IonHeader, IonSpinner, IonTitle, IonToolbar,
    ProfileFormComponent,
  ],
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
})
export class ProfilePage {
  private readonly profileApi = inject(ProfileApi);

  readonly profile = signal<Profile | null>(null);
  readonly isLoading = signal(false);

  ionViewWillEnter(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.profileApi.get().subscribe({
      next: (profile) => this.profile.set(profile),
      complete: () => this.isLoading.set(false),
      error: () => this.isLoading.set(false),
    });
  }
}
```

Import Ionic components individually from `@ionic/angular/standalone`. Do not import `IonicModule`.

**`features/profile/components/profile-form.component.ts`** — data in via `input()`, events out via `output()`.

```ts
import { Component, input, output } from '@angular/core';
import { IonButton, IonInput, IonItem } from '@ionic/angular/standalone';
import { Profile, UpdateProfileRequest } from '../../../api/profile.types';

@Component({
  selector: 'app-profile-form',
  standalone: true,
  imports: [IonButton, IonInput, IonItem],
  templateUrl: './profile-form.component.html',
  styleUrls: ['./profile-form.component.scss'],
})
export class ProfileFormComponent {
  readonly profile = input.required<Profile>();
  readonly disabled = input(false);
  readonly save = output<UpdateProfileRequest>();
}
```

**`features/profile/profile.routes.ts`**

```ts
import { Routes } from '@angular/router';

export const profileRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./profile.page').then((m) => m.ProfilePage),
  },
];
```

## Routing

Top-level registration lives in `app.routes.ts`; each feature owns its own routes file. Always lazy-load.

```ts
export const routes: Routes = [
  { path: '', redirectTo: 'tabs', pathMatch: 'full' },
  { path: 'auth', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.authRoutes) },
  { path: 'tabs', loadChildren: () => import('./features/tabs/tabs.routes').then((m) => m.tabsRoutes) },
  { path: '**', redirectTo: 'tabs' },
];
```

`tabs.routes.ts` declares `TabsPage` as the shell and lazy-loads each tab's feature as a child. Add a tab only for a top-level destination users reach frequently — details, edit forms and wizards are normal routes.

## Guards, interceptors, core services

- **Guards** control route access only. Keep them small; delegate session checks to a service.
- **Interceptors** handle cross-app HTTP concerns: auth token, global errors, logging. No endpoint-specific logic.
- **Core services** cover cross-feature concerns: storage, uploads, geolocation, camera, toast/alert, network status. Feature-specific business logic stays in the feature.

## Checklist — new feature

```text
api/<feature>.api.ts          # if it calls the backend
api/<feature>.types.ts        # if it has DTOs
features/<feature>/<feature>.routes.ts
features/<feature>/<feature>.page.{ts,html,scss,spec.ts}
features/<feature>/components/ # only if the page needs local components
```

Then register the route in `app.routes.ts` or `tabs.routes.ts`.

## Golden rules

1. All `*.api.ts` and `*.types.ts` in `api/`. Always.
2. Features own their pages, routes and local components.
3. Flat over nested.
4. Pages thin, HTTP in the API layer.
5. Promote to `shared/` only when reuse is real — not because a file is small.
6. Explicit names.
7. Consistency beats cleverness. A new file's location should be guessable without asking.
