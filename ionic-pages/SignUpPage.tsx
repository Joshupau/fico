import { useState } from 'react'
import { SignupForm } from "@/components/page/signup/SignupForm";
import { IonContent, IonPage } from '@ionic/react'
import { pendingReferral, rememberReferral } from '@/utils/referral'

export default function SignUpPage() {
  // An invite link (?ref=CODE): kept on the device and used once the new account signs in.
  const [invited] = useState(() => {
    rememberReferral()
    return !!pendingReferral()
  })
  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#f5f5f5] dark:bg-zinc-950 px-5 py-12">
          {invited && (
            <p role="status" className="w-full max-w-md rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
              <span aria-hidden="true">🤝 </span>
              A friend invited you. Sign up and your pets both get a Friendship scarf.
            </p>
          )}
          <SignupForm />
        </div>
      </IonContent>
    </IonPage>
  )
}
