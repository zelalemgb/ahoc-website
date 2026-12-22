'use client';
import {useFormBackgroundProcessing,useFormInitializing,useFormModified,useFormProcessing} from '@payloadcms/ui';

/** The same native Payload form that owns the save controls is the source
 * of truth. The host can read this marker synchronously before removing
 * the embedded editor. No form values or credentials are exposed. */
export function EmbeddedEditorState(){
 const modified=useFormModified();
 const processing=useFormProcessing();
 const initializing=useFormInitializing();
 const background=useFormBackgroundProcessing();
 const state=processing||background?'saving':initializing?'loading':modified?'dirty':'clean';
 return <span hidden data-ahoc-editor-state={state} aria-hidden="true"/>;
}
