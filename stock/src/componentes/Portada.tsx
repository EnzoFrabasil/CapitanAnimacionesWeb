import Image from "next/image";
import type { ReactNode } from "react";

export const Portada = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <main className="flex flex-1 items-center justify-center bg-crema px-4 py-10">
    <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-lg">
      <Image src="/marca/logo-circular.png" alt="Capitán Animaciones" width={512} height={512} priority className="mx-auto size-24 rounded-full" />
      <h1 className="mt-4 mb-5 text-center text-2xl">{titulo}</h1>
      {children}
    </div>
  </main>
);
