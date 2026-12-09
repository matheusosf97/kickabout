import { createContext, useContext } from 'react';

// Abre o perfil de uma pessoa ou a conversa com ela, de qualquer tela (por cima da tela atual).
export type PeopleNav = { openPerson: (uid: string, name?: string) => void; openChat: (uid: string, name?: string) => void };
export const PeopleNavCtx = createContext<PeopleNav>({ openPerson: () => {}, openChat: () => {} });
export const usePeopleNav = () => useContext(PeopleNavCtx);
