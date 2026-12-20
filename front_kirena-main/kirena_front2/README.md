# FrontAngularNest

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 17.3.17.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.

## Class 18

`PrimengModule` shares the PrimeNG imports and exports used by authentication and
inventory. The class endpoint `/pet/back` supports the query-builder examples
with two pets per page. Its bearer token comes from the existing session.

The pet administration screen loads the full list from `GET /pet` and paginates
it locally. New and Edit open a reactive form with breeds fetched from the API.
Saving sends the numeric breed ID through `POST /pet` or `PUT /pet/:id`. Delete
requires confirmation and calls `DELETE /pet/:id`. Each successful operation
reloads the table. Server-side search, order, and page combinations can be
exercised with the backend REST requests.

Start the API on port 3000, run `npm start`, sign in at `/auth/login`, then open
`/admin/pets`. Run `npm run build` and `npm test -- --watch=false
--browsers=ChromeHeadless` to check the frontend. Set `CHROME_BIN` to your Chrome
executable if it is unavailable on PATH.
