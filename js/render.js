//render.js
//渲染, 将输入的内容放到图片的对应位置
function render() {
    let miles_int = Math.floor(miles);
    let miles_dec = Math.round((miles - miles_int) * 100);
    let speeds_int = Math.floor(speeds);
    let speeds_dec = Math.round((speeds - speeds_int) * 100);
    let times = (speeds_dec / 60 + speeds_int) * miles;
    // 先把总用时四舍五入到整秒再拆时分秒, 避免秒位单独 round 出 60(如 00:02:60)
    let totalSec = Math.round(times * 60);
    let cost_hour = Math.floor(totalSec / 3600);
    let cost_min = Math.floor(totalSec / 60) % 60;
    let cost_sec = totalSec % 60;
    let calorie = Math.round(69 * miles * 1.036);
    document.getElementById("mile").innerHTML = String(miles_int) + "." + String(addZero(miles_dec));
    document.getElementById("date").innerHTML = String(date_year) + "/" + addZero(date_month) + "/" + addZero(date_day);
    document.getElementById("time").innerHTML = addZero(time_hour) + ":" + addZero(time_min);
    document.getElementById("temperature").innerHTML = String(temperature) + "℃";
    document.getElementById("humidity").innerHTML = String(humidity) + "%";
    document.getElementById("username").innerHTML = username;
    document.getElementById("keep-title").innerHTML = "Keep&nbsp;•&nbsp;" + keep_title;

    document.getElementById("speed").innerHTML = String(addZero(speeds_int)) + "'" + String(addZero(speeds_dec)) + '"';
    document.getElementById("cost-time").innerHTML = String(addZero(cost_hour)) + ":" + String(addZero(cost_min)) + ":" + String(addZero(cost_sec));
    document.getElementById("calorie").innerHTML = addZero(calorie);
}
