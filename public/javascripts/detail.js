const questionList = document.querySelector('.split > section');
const closeDetail = document.querySelector('.detail-close');

questionList.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.target.closest('form, a') && !event.target.closest('.active .card')) return;

    // 一覧の余白や、開いている質問を再度クリックしたとき
    event.preventDefault();
    closeDetail.form.requestSubmit();
});
