import { signOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { auth } from "./firebase";

function Logout() {
  return (
    <button type="button" className="icon-button" onClick={() => signOut(auth)} aria-label="Sign out" title="Sign out">
      <LogOut className="icon" aria-hidden="true" />
    </button>
  );
}

export default Logout;
