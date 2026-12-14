# Implant motion — release gate
This draft implements the reviewed motion between segmentation and the Map. **Do not merge or deploy until both reviewed binary assets are committed**:
- assets/dra-rebeca-implante-motion-vertical-30s-whatsapp.mp4 (540×960, H.264/AAC, 30 s, <1.1 MB)
- assets/dra-rebeca-motion-implante-poster.jpg (opening frame, 720×1280, <80 KB)

The existing consent and WhatsApp workflow are unchanged. Playback is manual, no autoplay. Native controls, textual steps and poster fallback remain available. The server accepts byte ranges for Safari/iOS. No analytics vendor, patient data, cookies or persistent IDs have been added. The first-party endpoint logs only allowlisted event tokens; map-start and map-complete use the cohort frozen at map start (watched / partial / not played / unseen). "Watched" requires playback coverage of at least 95% and ended; seeking alone is not a completed view.

Release gate: npm test must pass (missing binaries intentionally fail tests-motion.js); inspect 360/390/430 px and desktop, keyboard, manual play/pause, reduced motion, error fallback, CTA overlap, first-fold network and one event per milestone. Confirm real production telemetry only after authorized release, never simulate patient contacts. Review production URL after deployment. Rollback: revert the motion commit(s). No database changes.
