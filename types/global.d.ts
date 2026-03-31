declare module "bun:bundle" {
  export function feature(name: string): boolean;
}

declare module "audio-capture.node";
declare module "audio-capture-napi";
declare module "image-processor-napi";
declare module "modifiers-napi";
declare module "url-handler-napi";
declare module "react/compiler-runtime";

declare const MACRO: {
  VERSION: string;
  BUILD_TIME?: string;
  FEEDBACK_CHANNEL: string;
  PACKAGE_URL: string;
  ISSUES_EXPLAINER: string;
  VERSION_CHANGELOG?: string;
};
