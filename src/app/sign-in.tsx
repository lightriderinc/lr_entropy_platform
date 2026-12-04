'use client';

import LRButton from "@/components/ui/LRButton";

type Props = {
  onSignIn: () => Promise<void>;
};

const SignIn = ({ onSignIn }: Props) => {
  return (
    <LRButton
      type="button"
      variant="primary"
      className="min-w-[110px]"
      onClick={() => {
        onSignIn();
      }}
    >
      Log in
    </LRButton>
  );
};

export default SignIn;
