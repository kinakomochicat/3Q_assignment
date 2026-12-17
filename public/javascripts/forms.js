// 一覧の絞り込みを変更したら、選択中のカテゴリで検索する
for (const select of document.querySelectorAll('.search select')) {
    select.addEventListener('change', function() {
        document.getElementById('search-button').click();
    });
}

// ポップアップで開いたフォームも含め、空白だけの投稿を防ぐ
document.addEventListener('submit', function(event) {
    const form = event.target;
    if (!form.closest('.editor')) return;

    for (const field of form.querySelectorAll('input[required], textarea[required]')) {
        field.value = field.value.trim();
    }
    if (!form.reportValidity()) event.preventDefault();
});
