import "./App.css"
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useRef, useMemo, useEffect, useState } from "react"
import * as Y from "yjs"    // Yjs – Manages shared document state.
import { SocketIOProvider } from "y-socket.io"

function App() {
  const editorRef = useRef(null)
  const providerRef = useRef(null)
  const bindingRef = useRef(null)

  // ydoc stores the document, while yText represents the shared text inside it.
  const ydoc = useMemo(() => new Y.Doc(), [])
  const yText = useMemo(() => ydoc.getText("monaco"), [ydoc])

  // WebSocket connection (main section)
  // WebSocket is enabled inside the handleMount() function
  const handleMount = (editor) => {
    editorRef.current = editor

    const provider = new SocketIOProvider(
      "http://localhost:3000",
      "monaco",
      ydoc,
      {
        autoConnect: true,
        params: {
          name: "monaco",
        },
      }
    )
    providerRef.current = provider

    // Synchronization happens here
    // MonacoBinding is responsible for synchronizing editor changes with Yjs.
    const monacoBinding = new MonacoBinding(  
      yText,
      editor.getModel(),
      new Set([editor]),
      provider.awareness
    )
    bindingRef.current = monacoBinding
  }

  useEffect(() => {
    return () => {
      bindingRef.current?.destroy()
      providerRef.current?.disconnect()
      ydoc.destroy()
    }
  }, [ydoc])

  return (
    <main className="h-screen w-full bg-gray-950 flex gap-4 p-2">
      <aside className="h-full w-1/4 bg-amber-50 rounded-lg"></aside>
      <section className="w-3/4 bg-neutral-800 rounded-lg overflow-hidden">
        <Editor
          height="100%"
          defaultLanguage="javascript"
          theme="vs-dark"
          onMount={handleMount}
        />
      </section>
    </main>
  )
}

export default App

/*
       USER A                    USER B
         |                         |
    Monaco Editor             Monaco Editor
         |                         |
    MonacoBinding             MonacoBinding
         |                         |
       Y.Text                    Y.Text
         |                         |
       Y.Doc                     Y.Doc
         |                         |
   SocketIOProvider          SocketIOProvider
         |                         |
         +----------+--------------+
                    |
              Socket.IO Server
              localhost:3000
                    |
             Shared Room
               "monaco"
*/