// The site navigation is fixed and therefore occupies no document space.
// Reserve room for it in every admin view (including sign-in and loading).
export default function AdminLayout({ children }) {
  return <div className="bg-slate-950 pt-24">{children}</div>;
}
