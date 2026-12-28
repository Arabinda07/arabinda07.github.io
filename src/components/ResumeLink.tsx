export default function ResumeLink({ mobile = false }: { mobile?: boolean }) {
  return (
    <a href="assets/resume.pdf" download="Arabinda_Saha_Resume.pdf" target="_blank"
       rel="noopener noreferrer" className={mobile ? 'btn-resume' : 'lp-resume-btn'}>
      Download Resume <span className={mobile ? 'mobile-nav__arrow' : undefined} aria-hidden="true">↗</span>
    </a>
  );
}
