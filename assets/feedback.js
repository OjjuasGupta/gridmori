const feedback = document.querySelector('#playerFeedback');
feedback.addEventListener('submit', event => {
  event.preventDefault();
  const value = id => document.getElementById(id).value.trim();
  const body = [value('testItem'), value('result'), value('notes')].join('\n\n');
  location.href = 'mailto:filmfrenzy777@gmail.com?subject=Heartopia Art Tool%20player%20test&body=' + encodeURIComponent(body);
});
