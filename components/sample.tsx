import { deleteSample, openSample } from "@/server/actions";
import { ActionForm } from "./ui";
export const OpenSample = ({ button = "Open the sample academy", plain = false }: { button?: string; plain?: boolean }) => <ActionForm action={openSample} button={button} busy="Getting it ready" className="" second={!plain} plain={plain} />;
export const DeleteSample = () => <ActionForm action={deleteSample} button="Delete the sample academy" busy="Deleting" className="form" plain confirm="Delete the sample academy and everything you changed in it? Your real provider is not touched." />;
