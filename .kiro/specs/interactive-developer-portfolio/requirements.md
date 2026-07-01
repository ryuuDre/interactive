# Requirements Document

## Introduction

An interactive portfolio website for a full-stack software developer/software engineer. The portfolio uses Three.js for immersive 3D and WebGL-powered visual experiences, presenting the developer's skills, projects, experience, and contact information in a visually distinctive and engaging way. The site must be performant, accessible, and work across modern desktop and mobile browsers.

## Glossary

- **Portfolio**: The interactive developer portfolio web application described in this document
- **Visitor**: A person browsing the portfolio website
- **Scene**: A Three.js 3D rendering context displayed within a section of the Portfolio
- **Canvas**: The HTML5 canvas element used by Three.js for WebGL rendering
- **Hero Section**: The primary landing section displayed when the Portfolio first loads
- **Project Card**: A visual element representing a single software project with metadata
- **Skill Visualization**: An interactive 3D graphic representing the developer's technical skills and proficiency levels
- **Timeline**: A visual representation of the developer's work experience and education history
- **Contact Form**: The form through which a Visitor can send a message to the developer
- **Fallback**: A non-WebGL rendering path used when the Visitor's browser does not support WebGL
- **Loading Screen**: An overlay displayed while Portfolio assets are being fetched and initialized
- **Particle System**: A Three.js-based system of many small rendered points used for background animation
- **Section**: A distinct content area within the Portfolio (Hero, About, Skills, Projects, Experience, Contact). The Skills Section is conditional and may be absent when no skills are defined.

---

## Requirements

### Requirement 1: Hero Section with 3D Interactive Scene

**User Story:** As a Visitor, I want to see a visually striking 3D hero section when I first land on the portfolio, so that I immediately get a sense of the developer's technical creativity and skill.

#### Acceptance Criteria

1. WHEN the Portfolio loads successfully, THE Hero Section SHALL display a full-viewport Three.js Canvas with an animated 3D scene.
2. WHEN a Visitor moves the mouse anywhere on the page, THE Hero Scene SHALL respond by rotating on the Y-axis in proportion to horizontal pointer offset from the viewport center, clamped to ±15 degrees.
3. THE Hero Section SHALL display the developer's name, title (including at minimum "Full-Stack Software Engineer"), and a call-to-action button rendered as HTML overlaid on the Canvas.
4. WHEN a Visitor clicks the call-to-action button in the Hero Section, THE Portfolio SHALL smooth-scroll to the Projects Section with an animated transition that completes within 300ms to 800ms.
5. WHILE the Portfolio is loading assets, THE Loading Screen SHALL display an animated progress indicator that visually changes state at no fewer than 10 updates per second, and SHALL prevent pointer and keyboard interaction with the underlying content.
6. WHEN asset loading is complete, THE Loading Screen SHALL begin a 300ms fade-out transition and THE Hero Section SHALL become visible immediately underneath the fading overlay; IF the fade-out has not completed after 500ms from when loading finished, THE Portfolio SHALL immediately remove the Loading Screen overlay.
7. IF asset loading has not completed within 10 seconds of page load, THEN THE Portfolio SHALL remove the Loading Screen, display whatever Sections are ready, and render the Hero Section using the Fallback layout defined in Requirement 9 for any assets that failed to load.

---

### Requirement 2: Particle System Background

**User Story:** As a Visitor, I want to see a continuous ambient animation in the background, so that the portfolio feels alive and dynamic without being distracting.

#### Acceptance Criteria

1. THE Portfolio SHALL render a Particle System in the background Scene with particle count scaled to device capability: no fewer than 500 particles on devices with 2 or fewer logical CPU cores, no fewer than 1500 on devices with 3–7 logical CPU cores, and no fewer than 3000 on devices with 8 or more logical CPU cores, not exceeding 3000 particles total.
2. WHILE the Portfolio is active, THE Particle System SHALL animate continuously at a 1-second rolling average of no fewer than 30 frames per second on a device with a dedicated GPU, and no fewer than 20 frames per second on a device without a dedicated GPU.
3. WHEN a Visitor interacts with the Hero Section via mouse or touch, THE Particle System SHALL respond with a repulsion or attraction effect that displaces affected particles by no more than 80px from their rest positions within 150ms of the input event, and SHALL return all displaced particles to their rest positions within 500ms after the interaction ends.
4. WHERE the Visitor's device reports a `prefers-reduced-motion` media query value of `reduce`, THE Particle System SHALL display a static arrangement of particles with no continuous animation.

---

### Requirement 3: Skills Visualization

**User Story:** As a Visitor, I want to explore the developer's technical skills through an interactive 3D visualization, so that I can quickly understand their technology stack and proficiency level.

#### Acceptance Criteria

1. THE Skills Section SHALL render a 3D Skill Visualization using Three.js when at least one skill node is defined, grouping present skills into categories (e.g., Frontend, Backend, DevOps, Databases); IF no skill nodes are defined, THE Skills Section SHALL be hidden entirely and its navigation link SHALL be removed from the Navigation Bar.
2. WHEN a Visitor hovers over a skill node in the Skill Visualization, THE Portfolio SHALL display a tooltip showing the skill name and proficiency level within 100ms.
3. WHEN a Visitor clicks a skill category group that is not currently focused, THE Skill Visualization SHALL animate to isolate and focus on that group; WHEN a Visitor clicks the already-focused skill category group, THE Skill Visualization SHALL animate back to the default view showing all categories.
4. WHEN at least one skill node is defined, THE Skill Visualization SHALL include no fewer than 10 distinct skill nodes covering both frontend and backend technologies.
5. WHEN a Visitor's pointer leaves the Skills Section viewport, THE Skill Visualization SHALL animate back to its default rotation state within 1000ms.
6. THE Skill Visualization SHALL allow a Visitor to move focus between skill nodes using the Tab or arrow keys, display the same tooltip defined in criterion 2 for the focused node, and focus or unfocus a category group using the Enter or Space key, matching the behavior defined in criterion 3.

---

### Requirement 4: Projects Showcase

**User Story:** As a Visitor, I want to browse the developer's projects in an interactive, visually engaging layout, so that I can evaluate the quality and breadth of their work.

#### Acceptance Criteria

1. THE Projects Section SHALL display a minimum of 3 Project Cards, each containing a project title, description, technology tags, and links to the live demo and source repository.
2. WHEN a Visitor hovers over a Project Card, THE Portfolio SHALL display a 3D tilt or depth effect on the card using Three.js or CSS 3D transforms, responding to pointer position within the card bounds.
3. WHEN a Visitor clicks a Project Card's live demo link, THE Portfolio SHALL open the demo URL in a new browser tab.
4. WHEN a Visitor clicks a Project Card's repository link, THE Portfolio SHALL open the repository URL in a new browser tab.
5. WHEN a Project Card has a live demo URL that is an empty string or null, THE Portfolio SHALL hide the live demo link and display only the repository link; WHEN a Project Card has neither a live demo URL nor a repository URL, THE Portfolio SHALL display a placeholder label indicating no links are available.
6. THE Projects Section SHALL support keyboard navigation so that a Visitor can tab through Project Cards, each focused card SHALL display a visible focus indicator, and a Visitor SHALL be able to activate any link using the Enter key, which SHALL open the corresponding URL in a new browser tab.

---

### Requirement 5: Experience and Education Timeline

**User Story:** As a Visitor, I want to view the developer's career history in a chronological timeline, so that I can understand their professional background at a glance.

#### Acceptance Criteria

1. THE Timeline SHALL display work experience and education entries in reverse chronological order (most recent first).
2. WHEN a Timeline entry scrolls into the Visitor's viewport, THE Portfolio SHALL trigger an entrance animation for that entry that completes within 400ms.
3. WHEN a Visitor clicks on a Timeline entry, THE Portfolio SHALL expand the entry to show its title, organization or institution, date range, description, and any available technologies or achievements.
4. WHEN a Visitor clicks on an already-expanded Timeline entry, THE Portfolio SHALL collapse it to show only its title, organization or institution, and date range, hiding the description and supplemental detail.
5. THE Timeline SHALL include at least one work experience entry and one education entry.
6. WHEN a Visitor expands a Timeline entry while another entry is already expanded, THE Portfolio SHALL collapse the previously expanded entry before expanding the new one.
7. THE Timeline SHALL allow a Visitor to move focus to each entry using the Tab key and toggle its expanded or collapsed state using the Enter or Space key, matching the behavior defined in criteria 3, 4, and 6.

---

### Requirement 6: About Section

**User Story:** As a Visitor, I want to read a personal introduction about the developer, so that I can understand their background, interests, and professional philosophy.

#### Acceptance Criteria

1. THE About Section SHALL always display a developer bio, and the bio SHALL contain no fewer than 50 words.
2. THE About Section SHALL display a profile image whose `alt` attribute is a non-empty string that identifies the developer by name.
3. THE About Section SHALL include links to the developer's GitHub profile, LinkedIn profile, and downloadable résumé, each with a visible, non-empty label identifying its destination.
4. WHEN a Visitor clicks the résumé download link, THE Portfolio SHALL initiate a download of a PDF file with a non-empty filename.
5. IF the PDF is unavailable or the download fails, THEN THE Portfolio SHALL display an error message indicating the résumé could not be downloaded.
6. WHEN a Visitor clicks the GitHub or LinkedIn links, THE Portfolio SHALL open them in a new browser tab.

---

### Requirement 7: Contact Form

**User Story:** As a Visitor, I want to send a message to the developer directly from the portfolio, so that I can reach out for opportunities or collaboration without leaving the page.

#### Acceptance Criteria

1. THE Contact Form SHALL include required input fields for the Visitor's name (maximum 100 characters), email address (maximum 254 characters), and message body (maximum 2000 characters).
2. WHEN a Visitor submits the Contact Form with any of the name, email, or message fields empty, THE Contact Form SHALL display an inline validation error identifying each empty required field without navigating away from the page.
3. WHEN a Visitor submits the Contact Form with an email address that does not match the pattern `[local]@[domain].[tld]`, THE Contact Form SHALL display an inline validation error on the email field.
4. WHEN a Visitor submits a valid Contact Form with all validation errors resolved, THE Portfolio SHALL disable the submit button and display a loading indicator, send the message via a configured email service API, and display a confirmation message indicating the message was successfully sent within 5 seconds.
5. IF the email service API returns an error response, THEN THE Contact Form SHALL display a descriptive error message indicating the message could not be sent, preserve all field values as entered, and allow the Visitor to resubmit.
6. WHEN the Contact Form is successfully submitted, THE Portfolio SHALL reset all form fields to their empty state.
7. WHEN a Visitor submits the Contact Form successfully, THE Contact Form SHALL prevent further submissions for a cooldown period of at least 30 seconds and SHALL include an anti-spam measure (such as a honeypot field or token challenge) that silently rejects submissions failing the check.

---

### Requirement 8: Navigation

**User Story:** As a Visitor, I want a clear navigation system to move between sections, so that I can jump directly to the content I care about.

#### Acceptance Criteria

1. THE Portfolio SHALL display a navigation bar that is fixed at the top of the viewport and remains visible as the Visitor scrolls through the page.
2. WHEN a Visitor clicks a navigation link, THE Portfolio SHALL animate a scroll transition to the corresponding Section that completes within 600ms.
3. THE Navigation Bar SHALL highlight the navigation link corresponding to the Section whose top edge is closest to the top of the Visitor's viewport as the active link; WHEN no Section top edge is within the viewport, THE Navigation Bar SHALL maintain the previously active link as highlighted.
4. THE Navigation Bar SHALL include links to all visible Sections, in order: Hero, About, Skills (when the Skills Section is present), Projects, Experience, and Contact.
5. WHEN the viewport width is less than 768px, THE Navigation Bar SHALL collapse into a hamburger menu icon and hide all navigation links.
6. WHEN a Visitor taps the hamburger menu icon on a narrow viewport, THE Navigation Bar SHALL expand to display all navigation links in an overlay panel that covers the full viewport, move keyboard focus into the panel, and confine Tab focus to the panel's contents while it is open.
7. WHEN the mobile overlay is open, THE Portfolio SHALL close it and return focus to the hamburger menu icon when the Visitor taps a navigation link, taps outside the overlay panel, or presses the Escape key.

---

### Requirement 9: WebGL Fallback

**User Story:** As a Visitor on a device or browser that does not support WebGL, I want to still access the portfolio content, so that I am not excluded from viewing the developer's work.

#### Acceptance Criteria

1. WHEN the Portfolio initializes and detects that the Visitor's browser does not support WebGL, THE Portfolio SHALL render the Hero, About, Skills, Projects, Experience, and Contact Sections using a Fallback layout with CSS animations instead of Three.js Scenes.
2. IF WebGL context creation fails after initialization, THEN THE Portfolio SHALL catch the error, log it to the browser console, switch to the Fallback layout, and remain interactive with no uncaught exception propagated to the Visitor.
3. WHILE operating in Fallback mode, THE Portfolio SHALL display all content (bio, projects, skills, experience, contact form) and support full navigation and contact form submission as available in the standard WebGL layout.
4. WHEN a Visitor clicks a navigation link while in Fallback mode, THE Portfolio SHALL scroll to the corresponding Section using the same animated transition behavior defined for the standard layout.

---

### Requirement 10: Performance and Responsiveness

**User Story:** As a Visitor on any device, I want the portfolio to load quickly and respond fluidly, so that I have a smooth browsing experience regardless of my hardware.

#### Acceptance Criteria

1. THE Portfolio SHALL achieve a Lighthouse Performance score of 80 or above on desktop and 70 or above on mobile when measured on a production build with optimizations enabled.
2. WHEN the Visitor's viewport is resized, THE Portfolio SHALL reflow all Sections and resize all Canvases to fit the new dimensions within one animation frame.
3. THE Portfolio SHALL be fully usable on viewport widths from 320px to 2560px, with no horizontal scrollbar appearing and no interactive element clipped or unreachable at any width in that range.
4. WHEN the Portfolio page is unloaded, THE Portfolio SHALL dispose of all Three.js geometries, materials, and renderer resources.
5. WHEN a Section's Canvas leaves the DOM, THE Portfolio SHALL dispose of all Three.js geometries, materials, and renderer resources associated with that Canvas.
6. WHEN the Portfolio tab is hidden (document visibility state is `hidden`), THE Portfolio SHALL pause all animation loops.
7. WHEN the Portfolio tab's document visibility state becomes `visible`, THE Portfolio SHALL resume all animation loops.

---

### Requirement 11: Accessibility

**User Story:** As a Visitor who uses assistive technology, I want the portfolio to be navigable and understandable, so that I can access the content regardless of my ability.

#### Acceptance Criteria

1. THE Portfolio SHALL meet WCAG 2.1 Level AA contrast requirements: all non-decorative, non-disabled text SHALL have a contrast ratio of at least 4.5:1 against its background for normal-sized text, and at least 3:1 for large text (18pt or 14pt bold or larger).
2. THE Portfolio SHALL provide descriptive `aria-label` attributes on all interactive elements that do not have visible text labels, including icon-only buttons, icon-only links, and unlabeled form controls, each label being sufficient to identify the element's purpose.
3. THE Portfolio SHALL maintain a tab order such that every visible and enabled interactive element is reachable via the Tab key and the sequence is consistent with the visual reading order of the page.
4. WHEN a Three.js Canvas is rendered, THE Portfolio SHALL include an `aria-label` attribute on the Canvas element whose value is a non-empty string that is not visible in the standard viewport and that identifies both the subject and purpose of the visual content.
5. THE Portfolio SHALL not rely solely on color to convey any state, including active navigation links, form validation errors, and focused elements; each such state SHALL also be indicated by at least one additional visual cue such as an underline, weight change, border, or icon.
6. WHEN an interactive element receives keyboard focus, THE Portfolio SHALL display a visible focus indicator with a contrast ratio of at least 3:1 between the focused and unfocused states, in compliance with WCAG 2.1 AA Success Criterion 2.4.7.

---

### Requirement 12: Theme and Customization

**User Story:** As a Visitor, I want to be able to switch between light and dark display modes, so that I can view the portfolio comfortably in different lighting environments.

#### Acceptance Criteria

1. THE Portfolio SHALL default to the Visitor's system color scheme preference as reported by the `prefers-color-scheme` media query.
2. THE Portfolio SHALL display a theme toggle control that is operable by both pointer and keyboard, has an accessible label identifying its current state, and allows the Visitor to switch between dark and light modes.
3. WHEN a Visitor activates the theme toggle, THE Portfolio SHALL update all text colors, background colors, border colors, icon colors, and Three.js Scene lighting values within 16ms.
4. WHEN a Visitor reloads the page, THE Portfolio SHALL read `localStorage` for a theme preference saved by activating the theme toggle control, and restore that preference if present; otherwise THE Portfolio SHALL default to the system color scheme.
5. IF `localStorage` is unavailable, THEN THE Portfolio SHALL default to the system color scheme without displaying any error to the Visitor.

---

### Requirement 13: Reduced Motion

**User Story:** As a Visitor who is sensitive to motion or has set a reduced-motion preference, I want non-essential animations to be minimized across the entire portfolio, so that I can browse without discomfort.

#### Acceptance Criteria

1. WHERE the Visitor's device reports a `prefers-reduced-motion` media query value of `reduce`, THE Portfolio SHALL disable or replace with an instant state change the Hero Scene pointer-driven rotation (Requirement 1.2), the Skill Visualization rotation and focus animations (Requirement 3), and the Timeline entrance animations (Requirement 5.2).
2. WHERE the Visitor's device reports a `prefers-reduced-motion` media query value of `reduce`, THE Portfolio SHALL perform navigation and call-to-action scrolling (Requirements 1.4 and 8.2) as an instant jump to the target Section rather than an animated transition.
3. WHEN the Visitor changes their `prefers-reduced-motion` system setting while the Portfolio is open, THE Portfolio SHALL apply the corresponding motion behavior without requiring a page reload.
