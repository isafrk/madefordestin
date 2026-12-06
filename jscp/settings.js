/**
 * Clean, centralized configuration for "Made For Destin".
 * Replace photos in ./image/photos/ and customize wishes below before deploying.
 */
window.settings = {
    music: './music/hbdmusic1.mp3',
    countdown: 3,
    matrixText: 'HAPPYBIRTHDAY',
    matrixColor1: '#ff69b4',
    matrixColor2: '#ff1493',
    sequence: 'HAPPY|BIRTHDAY|TO|DESTIN|❤',
    sequenceColor: '#ff69b4',
    gift: './image/happy3.gif',
    enableBook: true,
    enableHeart: true,
    pages: [
        // Sheet 1 (data-page="0")
        {
            image: './image/theend.jpg',
            alt: 'Illustration of two hands reaching toward a glowing heart'
        },
        {
            image: './image/photos/b1.jpeg',
            alt: 'Special memory photo 1 for Destin'
        },

        // Sheet 2 (data-page="1")
        {
            image: './image/photos/b2.jpeg',
            alt: 'Special memory photo 2 for Destin',
            content: 'Happy Birthday Sayang 💗'
        },
        {
            image: './image/photos/b3.jpeg',
            alt: 'Special memory photo 3 for Destin'
        },

        // Sheet 3 (data-page="2")
        {
            image: './image/photos/b5.jpeg',
            alt: 'Special memory photo 4 for Destin',
            content: 'As long as you’re smiling, I’m happy. Stay happy, my love.'
        },
        {
            image: './image/theend.jpg',
            alt: 'Closing cover illustration of two hands and a red heart'
        }
    ]
};
