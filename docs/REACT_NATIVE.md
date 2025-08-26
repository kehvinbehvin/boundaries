# Comprehensive Research Report: Transitioning from React + Vite to React Native

## Introduction
React Native is an open-source framework developed by Meta Platforms that enables developers to build native mobile applications for iOS and Android using JavaScript and React paradigms. Unlike React for the web—which renders to the DOM—React Native translates your React components into platform-specific native UI elements, providing a near-native performance and look while leveraging a shared codebase ([reactnative.dev](https://reactnative.dev/docs/intro-react-native-components)).

This report explores: (1) core differences between React and React Native, (2) the development workflow and setup process, (3) key concepts for React + Vite developers, (4) development tools, build processes, and deployment distinctions, (5) differences between native components and web components, and (6) platform-specific development considerations.

## 1. Core Differences: React vs. React Native

### 1.1 Rendering Targets and Components
React for the web renders to HTML elements in the browser's DOM via ReactDOM, whereas React Native renders to native UI widgets using a bridge and JavaScript interfaces (JSI) ([reactnative.dev/architecture/glossary](https://reactnative.dev/architecture/glossary#javascript-interfaces-jsi)). React Native components such as `<View>`, `<Text>`, and `<Image>` map to `UIView`/`NSView` on iOS and `android.view.View` on Android instead of `<div>`, `<span>`, or `<img>` in HTML ([reactnative.dev/docs/components-and-apis](https://reactnative.dev/docs/components-and-apis)).

### 1.2 Architecture and Rendering Pipeline
React Native's architecture consists of three layers: the JavaScript thread, the native thread, and the UI thread. On the JavaScript side, React's reconciliation algorithm constructs a virtual tree, diffing changes to generate UI updates. These updates cross the bridge—now optimized via JSI—to the native side, where they are committed to the platform's UI manager. The new Fabric renderer consolidates render logic in C++ for performance and synchronous layout, supporting React Concurrent Features and reducing serialization overhead ([reactnative.dev/architecture/fabric-renderer](https://reactnative.dev/architecture/fabric-renderer)).

### 1.3 Styling and Layout
React Native employs a `StyleSheet` abstraction similar to CSS, but uses Flexbox by default for layout. Styles are defined as JavaScript objects, lacking cascading and global selectors found in web CSS. All measurements are unitless and represent density-independent pixels, automatically adapting to device pixel ratios ([reactnative.dev/docs/stylesheet](https://reactnative.dev/docs/stylesheet)).

### 1.4 APIs and Modules
React Native provides platform APIs—such as `PermissionsAndroid`, `ToastAndroid`, `ActionSheetIOS`, and device dimensions—accessible directly via JavaScript modules. Many web-centric APIs (e.g., `document`, `window`) are unavailable. Native functionality is accessed via built-in modules or community libraries, linked through CocoaPods (iOS) or Gradle (Android) ([reactnative.dev/docs/libraries](https://reactnative.dev/docs/libraries#finding-libraries)).

## 2. Development Workflow & Setup

### 2.1 Environment Setup
Developers can bootstrap a React Native project using the React Native CLI or a framework like Expo. The CLI approach requires native tools:
- macOS: Xcode, CocoaPods, Android Studio, Java JDK
- Windows/Linux: Android Studio, Java JDK
Install the CLI via `npm install -g react-native-cli`, initialize with `react-native init MyApp`, then run on simulators/emulators with `npx react-native run-ios` or `npx react-native run-android` ([reactnative.dev/docs/environment-setup](https://reactnative.dev/docs/environment-setup)).

Using Expo streamlines setup, avoiding direct native configuration. Install via `npx create-expo-app@latest`, then run `npx expo start` to launch Metro, the JavaScript bundler for React Native ([reactnative.dev/docs/environment-setup](https://reactnative.dev/docs/environment-setup)).

### 2.2 Metro Bundler
Metro handles bundling JavaScript and assets. Developers configure Metro via `metro.config.js`, extending defaults from `@react-native/metro-config` or `@expo/metro-config`. Custom loaders, asset extensions, and transformer options (e.g., inlineRequires) can optimize bundle size and startup performance ([reactnative.dev/docs/metro](https://reactnative.dev/docs/metro)).

### 2.3 Code Editing and Live Reload
React Native supports Fast Refresh for near-instant feedback. Edits to components update the running app state while preserving component state. Standard React tooling—ESLint, Prettier, TypeScript—integrates seamlessly.

## 3. Key Concepts for React + Vite Developers

### 3.1 Entry Points and Module Resolution
Vite uses ES modules and a dev server proxying assets. React Native uses Metro's custom resolver handling platform-specific file extensions (`.ios.js`, `.android.js`, `.native.js`) and asset loading. Unlike Vite's static file serving, Metro transforms and serves bundles via a packager on port 8081 ([reactnative.dev/docs/platform-specific-code](https://reactnative.dev/docs/platform-specific-code)).

### 3.2 JSX and Component Paradigms
JSX syntax remains identical, including support for functional components, hooks (`useState`, `useEffect`), and context. Event props differ: use `onPress` on `<Button>` instead of `onClick`, and keyboard handling utilizes `KeyboardAvoidingView` for virtual keyboard management ([reactnative.dev/docs/tutorial](https://reactnative.dev/docs/tutorial)).

### 3.3 Styling Differences
No CSS files: styles are JavaScript objects passed to `StyleSheet.create()`. Flexbox properties work the same, but units are implicit. Media queries are replaced by dimension queries (`Dimensions.get('window')`) or platform checks via the `Platform` module ([reactnative.dev/docs/layout-props](https://reactnative.dev/docs/layout-props#flex)).

### 3.4 Asset Handling
Static assets like images require importing or referencing via `require()`, triggering Metro's asset plugin. SVGs need custom transformer configuration (`assetExts`, `sourceExts`) in `metro.config.js` or libraries like `react-native-svg-transformer` ([reactnative.dev/docs/metro](https://reactnative.dev/docs/metro)).

## 4. Development Tools, Build Process, and Deployment

### 4.1 Native Build Tools
- Xcode: iOS simulator, code signing, archiving, TestFlight distribution
- Android Studio/Gradle: Android emulator, APK/AAB generation, Play Store deployment

### 4.2 Continuous Integration
CI pipelines integrate `react-native bundle` for asset pre-bundling, native build commands (`xcodebuild`, `gradle assembleRelease`), and environment-specific config injection via `.env` and libraries like `react-native-config`.

### 4.3 Deployment Differences
Web apps deploy to static hosting (Vite build output), while React Native apps require app store submission. Over-the-Air updates use services like CodePush or Expo's EAS Update, bypassing store review for JavaScript changes.

## 5. Native Components vs. Web Components

### 5.1 Component Semantics
React Native's `<View>` is analogous to `<div>` but offers no HTML semantics; accessibility roles must be assigned via props (`accessibilityRole`). Interactive elements use `<Pressable>` or `<TouchableOpacity>` instead of `<button>`. `<Text>` controls typography, replacing `<p>`, `<span>`, and heading tags ([reactnative.dev/docs/components-and-apis](https://reactnative.dev/docs/components-and-apis)).

### 5.2 APIs and Event Handling
Platform events—`onPress`, `onLongPress`, `onScroll`—map directly to native gestures. There is no DOM event system; rely on React Native's Gesture Responder System or libraries like `react-native-gesture-handler` for complex interactions.

## 6. Platform-Specific Considerations

### 6.1 Code Branching
Use the `Platform` module or platform-specific extensions (`.ios.js`, `.android.js`) for divergent logic. `Platform.select()` aids in conditional styling or component loading ([reactnative.dev/docs/platform-specific-code](https://reactnative.dev/docs/platform-specific-code)).

### 6.2 Performance Optimization
Leverage `FlatList`/`SectionList` for large lists instead of `ScrollView`. Avoid unnecessary bridge crossings by batching updates and using Fabric's synchronous rendering when needed. Monitor memory and CPU via Xcode Instruments and Android Profiler.

### 6.3 Permissions and Native Modules
Handle runtime permissions (`PermissionsAndroid`) and link native modules via CocoaPods/Gradle. Eject Expo projects for custom native code or third-party SDK integration.

### 6.4 Offline and Networking
Network requests use `fetch` or libraries like `axios`. Cache control and offline support utilize `AsyncStorage` or community packages like `react-native-mmkv` for high-speed key-value storage.

## Conclusion
Transitioning from React + Vite to React Native involves understanding native rendering targets, Metro bundling, native toolchains, and platform conventions. While core React concepts—JSX, hooks, component lifecycle, and state management—remain the same, React Native introduces unique components, styling paradigms, and APIs for native functionality. Mastery of platform-specific code organization, performance patterns, and deployment workflows will enable web-centric React developers to leverage React Native effectively for building performant, cross-platform mobile applications.