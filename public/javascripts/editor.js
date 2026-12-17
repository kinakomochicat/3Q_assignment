const dialog = document.querySelector('#editor-dialog');

// create.ejs のフォーム部分だけを、今の画面の上に表示する
async function openEditor(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const form = event.currentTarget;
    const body = form.method === 'post' ? new URLSearchParams(new FormData(form)) : undefined;
    if (dialog.open) return;

    dialog.textContent = '読み込み中…';
    dialog.showModal();
    const controller = new AbortController();
    dialog.addEventListener('close', () => controller.abort(), { once: true });

    try {
        const response = await fetch(form.action, { method: form.method, body, signal: controller.signal });
        const html = await response.text();
        if (!dialog.open || controller.signal.aborted) return;
        const page = new DOMParser().parseFromString(html, 'text/html');
        const editor = page.querySelector('.editor');
        if (!response.ok || !editor) {
            form.submit();
            return;
        }

        editor.querySelector('[data-cancel]').addEventListener('click', (event) => {
            event.preventDefault();
            dialog.close();
        });
        dialog.replaceChildren(editor);
        editor.querySelector('input:not([type=hidden]), textarea').focus({ preventScroll: true });
        dialog.scrollTop = 0;
    } catch (error) {
        if (!controller.signal.aborted) form.submit();
    }
}

if (typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-editor]').forEach((form) => {
        form.addEventListener('submit', openEditor);
    });
}

dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) {
        dialog.close();
    }
});

dialog.addEventListener('close', () => dialog.replaceChildren());
