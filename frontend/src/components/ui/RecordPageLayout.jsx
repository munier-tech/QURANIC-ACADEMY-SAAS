import { useEffect } from 'react';

// Consistent page wrapper for all record-management pages.
// Provides: page width, padding, responsive layout, scroll-to-top on route change.
const RecordPageLayout = ({ children, className = '', fullWidth = false }) => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div
      dir={document.dir || 'ltr'}
      className={`min-h-screen w-full bg-[#F7F5FA] ${fullWidth ? '' : 'px-3 sm:px-4 lg:px-6 py-4 sm:py-5 lg:py-6'} ${className}`}
    >
      <main className="flex-1">{children}</main>
    </div>
  );
};

export default RecordPageLayout;
