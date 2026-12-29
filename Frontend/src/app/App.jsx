import "./App.css"
import { Editor } from "@monaco-editor/react"
import { MonacoBinding } from "y-monaco"
import { useRef, useMemo, useEffect, useState } from "react"
import * as Y from "yjs"
import { SocketIOProvider } from "y-socket.io"

function App() {
  const editorRef = useRef(null)
  const [editor, setEditor] = useState(null)

  // Retrieve username from URL when the application loads
  const [username, setUsername] = useState(() => {
    return new URLSearchParams(window.location.search).get("username") || ""
  })

  const [users, setUsers] = useState([])

  // Create Yjs document
  const ydoc = useMemo(() => new Y.Doc(), [])
  const yText = useMemo(() => ydoc.getText("monaco"), [ydoc])

  // Monaco editor mount
  const handleMount = (editor) => {
    editorRef.current = editor
    setEditor(editor)
  }

  // Join application
  const handleJoin = (e) => {
    e.preventDefault()

    const name = e.target.username.value.trim()

    if (!name) return

    setUsername(name)

    window.history.pushState(
      {},
      "",
      `?username=${encodeURIComponent(name)}`
    )
  }

  // Socket.IO + Yjs connection
  useEffect(() => {
    if (!username || !editor) return

    const provider = new SocketIOProvider(
      "http://localhost:3000",
      "monaco",
      ydoc,
      {
        autoConnect: true,
        params: {
          name: username,
        },
      }
    )

    // Set current user's information
    provider.awareness.setLocalStateField("user", {
      username: username,
    })

    // Get currently connected users
    const updateUsers = () => {
      const states = Array.from(
        provider.awareness.getStates().values()
      )

      const connectedUsers = states
        .map((state) => state.user)
        .filter((user) => user && user.username)

      setUsers(connectedUsers)
    }

    // Initial user list
    updateUsers()

    // Listen for users joining and leaving
    provider.awareness.on("change", updateUsers)

    // Connect Monaco editor with Yjs
    const monacoBinding = new MonacoBinding(
      yText,
      editor.getModel(),
      new Set([editor]),
      provider.awareness
    )

    // Cleanup
    return () => {
      provider.awareness.off("change", updateUsers)

      monacoBinding.destroy()

      provider.awareness.setLocalState(null)

      provider.disconnect()
    }

  }, [username, editor, ydoc, yText])

  // Username form
  if (!username) {
    return (
      <main className="h-screen w-full bg-black flex items-center justify-center">
        <form
          onSubmit={handleJoin}
          className="w-48 flex flex-col gap-4"
        >
          <input
            type="text"
            placeholder="Enter your username"
            name="username"
            required
            className="w-full h-10 px-2 bg-gray-800 text-white text-sm italic
                      placeholder:text-gray-400 placeholder:italic
                      border-none outline-none focus:ring-1 focus:ring-gray-600"
          />

          <button
            type="submit"
            className="w-full h-10 bg-amber-50 text-gray-950
                      text-sm italic font-medium
                      border-none hover:bg-amber-100 transition-colors"
          >
            Join
          </button>
        </form>
      </main>
    )
  }

  // Collaborative editor
  return (
    <main className="h-screen w-full bg-gray-950 flex gap-4 p-2">

      {/* Connected Users Sidebar */}
        <aside className="h-full w-1/4 bg-amber-50">
        <h2 className="text-[17px] font-medium text-gray-800 px-4 py-3 border-b border-gray-200">
          Connected Users ({users.length})
        </h2>

        <ul className="px-4 py-2 space-y-2">
          {users.map((user, index) => (
            <li
              key={index}
              className="text-[13px] italic font-normal text-gray-600 py-1"
            >
              {user.username}
            </li>
          ))}
        </ul>
      </aside>

      {/* Monaco Editor */}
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